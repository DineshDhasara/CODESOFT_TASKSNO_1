import "dotenv/config";
import { PrismaClient, Role, AttendanceStatus, ExamType, ExamStatus, ResultStatus, FeeCategory, PaymentMethod, AnnouncementAudience, AnnouncementStatus, AnnouncementPriority, NotificationType, Gender, EnrollmentStatus } from "@prisma/client";
import argon2 from "argon2";
import Decimal from "decimal.js";
import { computeExamResult, calculateInvoiceBalance } from "@dhasara/shared";

const prisma = new PrismaClient();

// Deterministic PRNG (Mulberry32) so seed output is reproducible across runs
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20261225);

const FIRST_NAMES_M = [
  "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Reyansh", "Kabir", "Ishaan",
  "Rohan", "Karthik", "Siddharth", "Pranav", "Nikhil", "Varun", "Kunal", "Dev",
  "Harsh", "Manav", "Tushar", "Akash", "Rahul", "Samarth", "Yash", "Aryan",
  "Ritvik", "Dhruv", "Gaurav", "Ankit", "Abhishek", "Tanmay",
];
const FIRST_NAMES_F = [
  "Ananya", "Diya", "Saanvi", "Aadhya", "Kavya", "Meera", "Ishita", "Neha",
  "Priya", "Riya", "Shruti", "Pooja", "Sneha", "Tanvi", "Aditi", "Nandini",
  "Divya", "Kriti", "Simran", "Aishwarya", "Bhavna", "Chhavi", "Esha", "Gauri",
  "Harini", "Jhanvi", "Lakshmi", "Muskan", "Nisha", "Palak",
];
const LAST_NAMES = [
  "Sharma", "Verma", "Patel", "Iyer", "Nair", "Reddy", "Kulkarni", "Joshi",
  "Desai", "Gupta", "Mehta", "Bose", "Banerjee", "Chatterjee", "Menon", "Rao",
  "Kapoor", "Malhotra", "Singhal", "Agarwal", "Mishra", "Pandey", "Tiwari", "Bhat",
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function dateOnly(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

function formatDateISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

async function main() {
  console.log("[seed] Starting idempotent DHASARA database seed...");

  // --------------------------------------------------------------------------
  // 1. Institution Settings
  // --------------------------------------------------------------------------
  await prisma.institutionSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      institutionName: "DHASARA Academy",
      tagline: "Education. Simplified.",
      email: "registrar@dhasara.example",
      phone: "+91 80 4123 7890",
      address: "14 Knowledge Park Road, Indiranagar, Bengaluru, Karnataka 560038",
      website: "https://dhasara.example",
      currency: "INR",
      timezone: "Asia/Kolkata",
      dateFormat: "DD MMM YYYY",
      lowAttendanceThreshold: new Decimal("75.00"),
      lateAttendanceWeight: new Decimal("1.00"),
      excludeExcusedAttendance: true,
      supportLowMarksThreshold: new Decimal("40.00"),
      gpaEnabled: true,
    },
  });

  // --------------------------------------------------------------------------
  // 2. Academic Years & Terms
  // --------------------------------------------------------------------------
  const yearPrev = await prisma.academicYear.upsert({
    where: { name: "2025-2026" },
    update: {},
    create: {
      name: "2025-2026",
      startDate: dateOnly("2025-07-01"),
      endDate: dateOnly("2026-06-30"),
      isCurrent: false,
    },
  });

  const yearCurr = await prisma.academicYear.upsert({
    where: { name: "2026-2027" },
    update: { isCurrent: true },
    create: {
      name: "2026-2027",
      startDate: dateOnly("2026-07-01"),
      endDate: dateOnly("2027-06-30"),
      isCurrent: true,
    },
  });

  const term1 = await prisma.academicTerm.upsert({
    where: { academicYearId_name: { academicYearId: yearCurr.id, name: "Term 1 (Jul–Dec 2026)" } },
    update: { isCurrent: true },
    create: {
      academicYearId: yearCurr.id,
      name: "Term 1 (Jul–Dec 2026)",
      startDate: dateOnly("2026-07-01"),
      endDate: dateOnly("2026-12-31"),
      isCurrent: true,
    },
  });

  const term2 = await prisma.academicTerm.upsert({
    where: { academicYearId_name: { academicYearId: yearCurr.id, name: "Term 2 (Jan–Jun 2027)" } },
    update: { isCurrent: false },
    create: {
      academicYearId: yearCurr.id,
      name: "Term 2 (Jan–Jun 2027)",
      startDate: dateOnly("2027-01-01"),
      endDate: dateOnly("2027-06-30"),
      isCurrent: false,
    },
  });

  await prisma.institutionSettings.update({
    where: { id: "default" },
    data: {
      currentAcademicYearId: yearCurr.id,
      currentAcademicTermId: term1.id,
    },
  });

  // --------------------------------------------------------------------------
  // 3. Departments (4)
  // --------------------------------------------------------------------------
  const deptDefs = [
    { name: "Computer Science & Engineering", code: "CSE", headName: "Dr. Arvind Kulkarni", description: "Algorithms, software systems, databases, and applied computing." },
    { name: "Electronics & Communication", code: "ECE", headName: "Dr. Meenakshi Iyer", description: "Signal processing, embedded hardware, and communication networks." },
    { name: "Mechanical Engineering", code: "ME", headName: "Prof. Rajeshwar Rao", description: "Thermodynamics, design mechanics, and manufacturing systems." },
    { name: "Business Administration", code: "BBA", headName: "Dr. Kavita Malhotra", description: "Management fundamentals, financial accounting, and analytics." },
  ];

  const departments = new Map<string, { id: string; code: string; name: string }>();
  for (const d of deptDefs) {
    const rec = await prisma.department.upsert({
      where: { code: d.code },
      update: {},
      create: d,
    });
    departments.set(d.code, rec);
  }

  // --------------------------------------------------------------------------
  // 4. Classes & Sections (6 sections)
  // --------------------------------------------------------------------------
  const classDefs = [
    { dept: "CSE", name: "B.Tech CSE Year 1", code: "CSE-Y1", level: 1, sections: ["A", "B"] },
    { dept: "CSE", name: "B.Tech CSE Year 2", code: "CSE-Y2", level: 2, sections: ["A"] },
    { dept: "ECE", name: "B.Tech ECE Year 1", code: "ECE-Y1", level: 1, sections: ["A"] },
    { dept: "ME", name: "B.Tech ME Year 1", code: "ME-Y1", level: 1, sections: ["A"] },
    { dept: "BBA", name: "BBA Year 1", code: "BBA-Y1", level: 1, sections: ["A"] },
  ];

  const classes = new Map<string, { id: string; code: string; departmentId: string }>();
  const sections: Array<{ id: string; key: string; classId: string; classCode: string; departmentId: string; deptCode: string; name: string }> = [];

  for (const c of classDefs) {
    const dept = departments.get(c.dept)!;
    const cls = await prisma.class.upsert({
      where: { code: c.code },
      update: {},
      create: {
        departmentId: dept.id,
        name: c.name,
        code: c.code,
        level: c.level,
      },
    });
    classes.set(c.code, { id: cls.id, code: cls.code, departmentId: dept.id });

    for (const sName of c.sections) {
      const sec = await prisma.section.upsert({
        where: { classId_name: { classId: cls.id, name: sName } },
        update: {},
        create: { classId: cls.id, name: sName, capacity: 35 },
      });
      sections.push({
        id: sec.id,
        key: `${c.code}-${sName}`,
        classId: cls.id,
        classCode: c.code,
        departmentId: dept.id,
        deptCode: c.dept,
        name: sName,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5. Subjects (12)
  // --------------------------------------------------------------------------
  const subjectDefs = [
    { code: "CS101", name: "Programming Fundamentals", dept: "CSE", cls: "CSE-Y1", credits: 4 },
    { code: "CS102", name: "Discrete Mathematics", dept: "CSE", cls: "CSE-Y1", credits: 3 },
    { code: "CS103", name: "Digital Logic Design", dept: "CSE", cls: "CSE-Y1", credits: 3 },
    { code: "CS201", name: "Data Structures & Algorithms", dept: "CSE", cls: "CSE-Y2", credits: 4 },
    { code: "CS202", name: "Database Management Systems", dept: "CSE", cls: "CSE-Y2", credits: 4 },
    { code: "CS203", name: "Operating Systems", dept: "CSE", cls: "CSE-Y2", credits: 3 },
    { code: "EC101", name: "Circuit Theory", dept: "ECE", cls: "ECE-Y1", credits: 4 },
    { code: "EC102", name: "Signals & Systems", dept: "ECE", cls: "ECE-Y1", credits: 3 },
    { code: "ME101", name: "Engineering Mechanics", dept: "ME", cls: "ME-Y1", credits: 4 },
    { code: "ME102", name: "Thermodynamics", dept: "ME", cls: "ME-Y1", credits: 3 },
    { code: "BA101", name: "Financial Accounting", dept: "BBA", cls: "BBA-Y1", credits: 3 },
    { code: "BA102", name: "Principles of Management", dept: "BBA", cls: "BBA-Y1", credits: 3 },
  ];

  const subjects = new Map<string, { id: string; code: string; name: string; classId: string; classCode: string; departmentId: string }>();
  for (const sub of subjectDefs) {
    const dept = departments.get(sub.dept)!;
    const cls = classes.get(sub.cls)!;
    const rec = await prisma.subject.upsert({
      where: { code: sub.code },
      update: {},
      create: {
        code: sub.code,
        name: sub.name,
        departmentId: dept.id,
        classId: cls.id,
        credits: new Decimal(sub.credits),
        description: `Core academic course for ${sub.cls}.`,
      },
    });
    subjects.set(sub.code, { id: rec.id, code: rec.code, name: rec.name, classId: cls.id, classCode: sub.cls, departmentId: dept.id });
  }

  // --------------------------------------------------------------------------
  // 6. Classrooms (6)
  // --------------------------------------------------------------------------
  const roomDefs = [
    { name: "Room A-101", building: "Aryabhata Block", capacity: 45 },
    { name: "Room A-102", building: "Aryabhata Block", capacity: 45 },
    { name: "Lab C-201", building: "Raman Computing Wing", capacity: 40 },
    { name: "Room B-104", building: "Visvesvaraya Block", capacity: 40 },
    { name: "Room M-102", building: "Kalam Engineering Block", capacity: 40 },
    { name: "Seminar Hall D-301", building: "Management Wing", capacity: 60 },
  ];
  const classrooms: Array<{ id: string; name: string }> = [];
  for (const r of roomDefs) {
    const rec = await prisma.classroom.upsert({
      where: { name: r.name },
      update: {},
      create: r,
    });
    classrooms.push(rec);
  }

  // --------------------------------------------------------------------------
  // 7. Grade Scale (Configurable in DB)
  // --------------------------------------------------------------------------
  let defaultScale = await prisma.gradeScale.findUnique({ where: { name: "Standard 10-Point Scale" } });
  const gradeBandsData = [
    { label: "A+", minPercent: 90, maxPercent: 100, gradePoint: 10.0, remark: "Outstanding" },
    { label: "A", minPercent: 80, maxPercent: 89.99, gradePoint: 9.0, remark: "Excellent" },
    { label: "B+", minPercent: 70, maxPercent: 79.99, gradePoint: 8.0, remark: "Very Good" },
    { label: "B", minPercent: 60, maxPercent: 69.99, gradePoint: 7.0, remark: "Good" },
    { label: "C", minPercent: 50, maxPercent: 59.99, gradePoint: 6.0, remark: "Satisfactory" },
    { label: "D", minPercent: 40, maxPercent: 49.99, gradePoint: 5.0, remark: "Pass" },
    { label: "F", minPercent: 0, maxPercent: 39.99, gradePoint: 0.0, remark: "Needs Improvement" },
  ];

  if (!defaultScale) {
    defaultScale = await prisma.gradeScale.create({
      data: {
        name: "Standard 10-Point Scale",
        isDefault: true,
        gpaEnabled: true,
        bands: {
          create: gradeBandsData.map((b) => ({
            label: b.label,
            minPercent: new Decimal(b.minPercent),
            maxPercent: new Decimal(b.maxPercent),
            gradePoint: new Decimal(b.gradePoint),
            remark: b.remark,
          })),
        },
      },
    });
  }

  // --------------------------------------------------------------------------
  // 8. Admin Account
  // --------------------------------------------------------------------------
  const adminHash = await hashPassword("Admin@Demo2027!");
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@dhasara.example" },
    update: {},
    create: {
      email: "admin@dhasara.example",
      username: "admin",
      fullName: "Dr. Nandita Subramanian",
      passwordHash: adminHash,
      role: Role.ADMIN,
      isActive: true,
      notificationPreference: { create: {} },
    },
  });

  // --------------------------------------------------------------------------
  // 9. Teachers (12) + Teacher Assignments
  // --------------------------------------------------------------------------
  const teacherHash = await hashPassword("Teacher@Demo2027!");
  const teacherDefs = [
    { empId: "EMP-1001", email: "teacher@dhasara.example", username: "teacher", name: "Prof. Vikramaditya Rao", dept: "CSE", designation: "Senior Associate Professor", qual: "M.Tech, Ph.D. (Computer Science)" },
    { empId: "EMP-1002", email: "ananya.kulkarni@dhasara.example", username: "t.ananya", name: "Dr. Ananya Kulkarni", dept: "CSE", designation: "Professor", qual: "Ph.D. (Algorithms)" },
    { empId: "EMP-1003", email: "suresh.menon@dhasara.example", username: "t.suresh", name: "Prof. Suresh Menon", dept: "CSE", designation: "Assistant Professor", qual: "M.Tech (Software Engineering)" },
    { empId: "EMP-1004", email: "priya.nair@dhasara.example", username: "t.priya", name: "Dr. Priya Nair", dept: "CSE", designation: "Associate Professor", qual: "Ph.D. (Database Systems)" },
    { empId: "EMP-1005", email: "deepak.sharma@dhasara.example", username: "t.deepak", name: "Prof. Deepak Sharma", dept: "CSE", designation: "Assistant Professor", qual: "M.Tech (Distributed Systems)" },
    { empId: "EMP-1006", email: "rekha.iyer@dhasara.example", username: "t.rekha", name: "Dr. Rekha Iyer", dept: "CSE", designation: "Associate Professor", qual: "Ph.D. (Operating Systems)" },
    { empId: "EMP-1007", email: "karthik.reddy@dhasara.example", username: "t.karthik", name: "Prof. Karthik Reddy", dept: "ECE", designation: "Associate Professor", qual: "M.Tech (VLSI Design)" },
    { empId: "EMP-1008", email: "swati.desai@dhasara.example", username: "t.swati", name: "Dr. Swati Desai", dept: "ECE", designation: "Professor", qual: "Ph.D. (Signal Processing)" },
    { empId: "EMP-1009", email: "rajesh.verma@dhasara.example", username: "t.rajesh", name: "Prof. Rajesh Verma", dept: "ME", designation: "Associate Professor", qual: "M.Tech (Thermal Engineering)" },
    { empId: "EMP-1010", email: "meera.joshi@dhasara.example", username: "t.meera", name: "Dr. Meera Joshi", dept: "ME", designation: "Assistant Professor", qual: "Ph.D. (Applied Mechanics)" },
    { empId: "EMP-1011", email: "amit.kapoor@dhasara.example", username: "t.amit", name: "Prof. Amit Kapoor", dept: "BBA", designation: "Associate Professor", qual: "MBA, CA (Finance)" },
    { empId: "EMP-1012", email: "sunita.bose@dhasara.example", username: "t.sunita", name: "Dr. Sunita Bose", dept: "BBA", designation: "Professor", qual: "Ph.D. (Organizational Behavior)" },
  ];

  const teachers: Array<{ id: string; userId: string; empId: string; name: string }> = [];
  for (let i = 0; i < teacherDefs.length; i++) {
    const t = teacherDefs[i];
    const dept = departments.get(t.dept)!;
    const user = await prisma.user.upsert({
      where: { email: t.email },
      update: {},
      create: {
        email: t.email,
        username: t.username,
        fullName: t.name,
        passwordHash: teacherHash,
        role: Role.TEACHER,
        isActive: true,
        notificationPreference: { create: {} },
      },
    });
    const teacher = await prisma.teacher.upsert({
      where: { employeeId: t.empId },
      update: {},
      create: {
        userId: user.id,
        employeeId: t.empId,
        fullName: t.name,
        email: t.email,
        phone: `+91 98450 ${String(10100 + i * 37).padStart(5, "0")}`,
        departmentId: dept.id,
        designation: t.designation,
        qualification: t.qual,
        joiningDate: dateOnly(`202${(i % 4) + 1}-0${(i % 8) + 1}-15`),
        bio: `Dedicated faculty member in the ${dept.name} department with extensive teaching and research experience.`,
      },
    });
    teachers.push({ id: teacher.id, userId: user.id, empId: t.empId, name: t.name });
  }

  // Assign teachers cleanly to subjects & sections
  const assignmentDefs = [
    { teacherIdx: 0, subCode: "CS101", secKey: "CSE-Y1-A", isClassTeacher: true },
    { teacherIdx: 0, subCode: "CS101", secKey: "CSE-Y1-B", isClassTeacher: false },
    { teacherIdx: 1, subCode: "CS102", secKey: "CSE-Y1-A", isClassTeacher: false },
    { teacherIdx: 1, subCode: "CS102", secKey: "CSE-Y1-B", isClassTeacher: true },
    { teacherIdx: 2, subCode: "CS103", secKey: "CSE-Y1-A", isClassTeacher: false },
    { teacherIdx: 2, subCode: "CS103", secKey: "CSE-Y1-B", isClassTeacher: false },
    { teacherIdx: 3, subCode: "CS201", secKey: "CSE-Y2-A", isClassTeacher: true },
    { teacherIdx: 4, subCode: "CS202", secKey: "CSE-Y2-A", isClassTeacher: false },
    { teacherIdx: 5, subCode: "CS203", secKey: "CSE-Y2-A", isClassTeacher: false },
    { teacherIdx: 6, subCode: "EC101", secKey: "ECE-Y1-A", isClassTeacher: true },
    { teacherIdx: 7, subCode: "EC102", secKey: "ECE-Y1-A", isClassTeacher: false },
    { teacherIdx: 8, subCode: "ME101", secKey: "ME-Y1-A", isClassTeacher: true },
    { teacherIdx: 9, subCode: "ME102", secKey: "ME-Y1-A", isClassTeacher: false },
    { teacherIdx: 10, subCode: "BA101", secKey: "BBA-Y1-A", isClassTeacher: true },
    { teacherIdx: 11, subCode: "BA102", secKey: "BBA-Y1-A", isClassTeacher: false },
  ];

  for (const a of assignmentDefs) {
    const teacher = teachers[a.teacherIdx];
    const subject = subjects.get(a.subCode)!;
    const sec = sections.find((s) => s.key === a.secKey)!;
    await prisma.teacherAssignment.upsert({
      where: {
        teacherId_subjectId_sectionId_academicTermId: {
          teacherId: teacher.id,
          subjectId: subject.id,
          sectionId: sec.id,
          academicTermId: term1.id,
        },
      },
      update: {},
      create: {
        teacherId: teacher.id,
        subjectId: subject.id,
        sectionId: sec.id,
        academicTermId: term1.id,
        isClassTeacher: a.isClassTeacher,
      },
    });
  }

  // --------------------------------------------------------------------------
  // 10. Students (120 — 20 per section) + Guardians + Enrollments
  // --------------------------------------------------------------------------
  const studentHash = await hashPassword("Student@Demo2027!");
  const students: Array<{
    id: string;
    userId: string;
    admissionNumber: string;
    fullName: string;
    sectionKey: string;
    sectionId: string;
    classId: string;
    classCode: string;
    departmentId: string;
    deptCode: string;
    isLowAttender: boolean;
  }> = [];

  let studentSeq = 1;
  for (const sec of sections) {
    for (let k = 0; k < 20; k++) {
      const idx = studentSeq++;
      const isDemoStudent = idx === 1;
      const isFemale = rng() > 0.48;
      const firstName = isDemoStudent ? "Aarav" : pick(isFemale ? FIRST_NAMES_F : FIRST_NAMES_M);
      const lastName = isDemoStudent ? "Sharma" : pick(LAST_NAMES);
      const fullName = `${firstName} ${lastName}`;
      const admissionNumber = `ADM-2026-${String(idx).padStart(4, "0")}`;
      const email = isDemoStudent
        ? "student@dhasara.example"
        : `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${idx}@student.dhasara.example`;
      const username = isDemoStudent ? "student" : `s${String(idx).padStart(4, "0")}`;

      const user = await prisma.user.upsert({
        where: { email },
        update: {},
        create: {
          email,
          username,
          fullName,
          passwordHash: studentHash,
          role: Role.STUDENT,
          isActive: true,
          notificationPreference: { create: {} },
        },
      });

      let student = await prisma.student.findUnique({ where: { admissionNumber } });
      if (!student) {
        const birthYear = sec.classCode.includes("Y2") ? 2006 : 2007;
        const birthMonth = String(Math.floor(rng() * 12) + 1).padStart(2, "0");
        const birthDay = String(Math.floor(rng() * 27) + 1).padStart(2, "0");
        student = await prisma.student.create({
          data: {
            userId: user.id,
            admissionNumber,
            fullName,
            email,
            phone: `+91 98${String(10000000 + idx * 7123).slice(0, 8)}`,
            dateOfBirth: dateOnly(`${birthYear}-${birthMonth}-${birthDay}`),
            gender: isDemoStudent ? Gender.MALE : isFemale ? Gender.FEMALE : Gender.MALE,
            bloodGroup: pick(["A+", "A-", "B+", "B-", "O+", "O-", "AB+"]),
            address: `${10 + (idx % 90)}, ${pick(["MG Road", "Brigade Layout", "Jayanagar 4th Block", "Koramangala", "Whitefield", "HSR Layout"])}, Bengaluru`,
            emergencyContact: `+91 99${String(20000000 + idx * 4567).slice(0, 8)}`,
            admissionDate: dateOnly(sec.classCode.includes("Y2") ? "2025-07-14" : "2026-07-10"),
            rollNumber: `${sec.key}-${String(k + 1).padStart(2, "0")}`,
            status: idx === 119 ? EnrollmentStatus.SUSPENDED : EnrollmentStatus.ACTIVE,
            departmentId: sec.departmentId,
            classId: sec.classId,
            sectionId: sec.id,
            guardians: {
              create: {
                fullName: `${pick(FIRST_NAMES_M)} ${lastName}`,
                relationship: isFemale ? "Father" : "Parent",
                phone: `+91 99${String(20000000 + idx * 4567).slice(0, 8)}`,
                email: `guardian.${idx}@family.example`,
                occupation: pick(["Software Engineer", "Physician", "Civil Engineer", "Educator", "Business Owner", "Chartered Accountant"]),
                isPrimary: true,
              },
            },
          },
        });
      }

      // Current year enrollment
      await prisma.enrollment.upsert({
        where: { studentId_academicYearId: { studentId: student.id, academicYearId: yearCurr.id } },
        update: {},
        create: {
          studentId: student.id,
          academicYearId: yearCurr.id,
          classId: sec.classId,
          sectionId: sec.id,
          rollNumber: student.rollNumber,
          status: student.status,
        },
      });

      // Previous year enrollment history for Y2 students
      if (sec.classCode === "CSE-Y2") {
        const y1Cls = classes.get("CSE-Y1")!;
        const y1Sec = sections.find((s) => s.key === "CSE-Y1-A")!;
        await prisma.enrollment.upsert({
          where: { studentId_academicYearId: { studentId: student.id, academicYearId: yearPrev.id } },
          update: {},
          create: {
            studentId: student.id,
            academicYearId: yearPrev.id,
            classId: y1Cls.id,
            sectionId: y1Sec.id,
            rollNumber: `CSE-Y1-A-${String(k + 1).padStart(2, "0")}`,
            status: EnrollmentStatus.GRADUATED,
            endedAt: dateOnly("2026-06-25"),
            notes: "Promoted to B.Tech CSE Year 2",
          },
        });
      }

      students.push({
        id: student.id,
        userId: user.id,
        admissionNumber,
        fullName,
        sectionKey: sec.key,
        sectionId: sec.id,
        classId: sec.classId,
        classCode: sec.classCode,
        departmentId: sec.departmentId,
        deptCode: sec.deptCode,
        isLowAttender: k === 17 || k === 18, // 2 low-attendance students per section (12 total)
      });
    }
  }

  // --------------------------------------------------------------------------
  // 11. Timetable Entries (Conflict-free Mon–Fri schedule)
  // --------------------------------------------------------------------------
  const existingTimetableCount = await prisma.timetableEntry.count();
  if (existingTimetableCount === 0) {
    const timeSlots = [
      { start: "09:00", end: "10:00" },
      { start: "10:15", end: "11:15" },
      { start: "11:30", end: "12:30" },
      { start: "14:00", end: "15:00" },
    ];
    for (let secIdx = 0; secIdx < sections.length; secIdx++) {
      const sec = sections[secIdx];
      const secAssignments = assignmentDefs.filter((a) => a.secKey === sec.key);
      const room = classrooms[secIdx % classrooms.length];
      for (let day = 1; day <= 5; day++) {
        // 2-3 classes per day, staggered across slots so teachers never overlap
        for (let slotOffset = 0; slotOffset < secAssignments.length; slotOffset++) {
          const a = secAssignments[(day + slotOffset) % secAssignments.length];
          // Give CSE-Y1-B slot offset +1 so Prof. Vikramaditya Rao (CSE-Y1-A & B) never conflicts
          const slotIdx = (slotOffset + (sec.key === "CSE-Y1-B" ? 2 : 0)) % timeSlots.length;
          const slot = timeSlots[slotIdx];
          const teacher = teachers[a.teacherIdx];
          const sub = subjects.get(a.subCode)!;
          await prisma.timetableEntry.create({
            data: {
              academicTermId: term1.id,
              sectionId: sec.id,
              subjectId: sub.id,
              teacherId: teacher.id,
              classroomId: room.id,
              dayOfWeek: day,
              startTime: slot.start,
              endTime: slot.end,
            },
          });
        }
      }
    }
    console.log("[seed] Created conflict-free weekly timetable.");
  }

  // --------------------------------------------------------------------------
  // 12. 95 Days of Historical Attendance
  // --------------------------------------------------------------------------
  const existingSessions = await prisma.attendanceSession.count();
  if (existingSessions === 0) {
    console.log("[seed] Generating ~95 days of historical attendance records...");
    const endDate = dateOnly("2026-12-24"); // up to yesterday relative to 2026-12-25
    const attendanceDates: Date[] = [];
    for (let d = 115; d >= 0; d--) {
      const dt = new Date(endDate.getTime() - d * 86400000);
      if (dt.getUTCDay() !== 0) {
        // Exclude Sundays
        attendanceDates.push(dt);
      }
    }
    // Keep last 95 working days
    const targetDates = attendanceDates.slice(-95);

    for (const dt of targetDates) {
      for (let i = 0; i < assignmentDefs.length; i++) {
        // Schedule ~2 sessions per assignment per day? No, 1 session every other day per subject keeps DB snappy (~850 sessions, ~17,000 rows)
        const dayIndex = Math.floor(dt.getTime() / 86400000);
        if ((dayIndex + i) % 2 !== 0 && dt !== targetDates[targetDates.length - 1]) continue;
        // On the very latest date (yesterday), record all primary subjects for crisp "Today's attendance"
        const a = assignmentDefs[i];
        const sec = sections.find((s) => s.key === a.secKey)!;
        const sub = subjects.get(a.subCode)!;
        const teacher = teachers[a.teacherIdx];
        const secStudents = students.filter((st) => st.sectionId === sec.id);

        const session = await prisma.attendanceSession.create({
          data: {
            sectionId: sec.id,
            subjectId: sub.id,
            academicTermId: term1.id,
            sessionDate: dt,
            sessionSlot: `PERIOD-${(i % 4) + 1}`,
            topic: `Unit ${((dayIndex + i) % 5) + 1}: Core Lecture`,
            markedById: teacher.userId,
          },
        });

        await prisma.attendanceRecord.createMany({
          data: secStudents.map((st) => {
            const roll = rng();
            let status: AttendanceStatus;
            if (st.isLowAttender) {
              status =
                roll < 0.52
                  ? AttendanceStatus.PRESENT
                  : roll < 0.88
                    ? AttendanceStatus.ABSENT
                    : roll < 0.95
                      ? AttendanceStatus.LATE
                      : AttendanceStatus.EXCUSED;
            } else {
              status =
                roll < 0.85
                  ? AttendanceStatus.PRESENT
                  : roll < 0.91
                    ? AttendanceStatus.LATE
                    : roll < 0.95
                      ? AttendanceStatus.EXCUSED
                      : AttendanceStatus.ABSENT;
            }
            return {
              sessionId: session.id,
              studentId: st.id,
              status,
              remarks:
                status === AttendanceStatus.EXCUSED
                  ? "Approved medical leave"
                  : status === AttendanceStatus.LATE
                    ? "Arrived 10 mins late"
                    : null,
            };
          }),
        });
      }
    }
    console.log("[seed] Historical attendance complete.");
  }

  // --------------------------------------------------------------------------
  // 13. Examinations & Results (Published + Draft + Scheduled)
  // --------------------------------------------------------------------------
  const existingExams = await prisma.exam.count();
  if (existingExams === 0) {
    const internalExam = await prisma.exam.create({
      data: {
        name: "Internal Assessment I — 2026",
        type: ExamType.INTERNAL,
        academicTermId: term1.id,
        gradeScaleId: defaultScale.id,
        startDate: dateOnly("2026-09-10"),
        endDate: dateOnly("2026-09-18"),
        description: "First continuous internal assessment across all departments.",
        status: ExamStatus.PUBLISHED,
        publishedAt: dateOnly("2026-09-28"),
      },
    });

    const midtermExam = await prisma.exam.create({
      data: {
        name: "Midterm Examination — Term 1",
        type: ExamType.MIDTERM,
        academicTermId: term1.id,
        gradeScaleId: defaultScale.id,
        startDate: dateOnly("2026-11-02"),
        endDate: dateOnly("2026-11-12"),
        description: "Comprehensive midterm examination covering Units 1–3.",
        status: ExamStatus.PUBLISHED,
        publishedAt: dateOnly("2026-11-24"),
      },
    });

    const finalExam = await prisma.exam.create({
      data: {
        name: "Semester Final Examination — Term 1",
        type: ExamType.FINAL,
        academicTermId: term1.id,
        gradeScaleId: defaultScale.id,
        startDate: dateOnly("2027-01-08"),
        endDate: dateOnly("2027-01-20"),
        description: "Upcoming Term 1 end-semester examination. Draft marks ready for entry.",
        status: ExamStatus.SCHEDULED,
      },
    });

    const bands = gradeBandsData.map((b) => ({
      label: b.label,
      minPercent: b.minPercent,
      maxPercent: b.maxPercent,
      gradePoint: b.gradePoint,
    }));

    const examPlans = [
      { exam: internalExam, baseDate: "2026-09-10", maxMarks: 50, passingMarks: 20, publish: true, enterMarks: true },
      { exam: midtermExam, baseDate: "2026-11-02", maxMarks: 100, passingMarks: 40, publish: true, enterMarks: true },
      { exam: finalExam, baseDate: "2027-01-08", maxMarks: 100, passingMarks: 40, publish: false, enterMarks: false },
    ];

    for (const plan of examPlans) {
      for (let i = 0; i < assignmentDefs.length; i++) {
        const a = assignmentDefs[i];
        const sec = sections.find((s) => s.key === a.secKey)!;
        const sub = subjects.get(a.subCode)!;
        const teacher = teachers[a.teacherIdx];
        const dt = new Date(dateOnly(plan.baseDate).getTime() + (i % 6) * 86400000);

        const examSub = await prisma.examSubject.create({
          data: {
            examId: plan.exam.id,
            subjectId: sub.id,
            sectionId: sec.id,
            examDate: dt,
            startTime: i % 2 === 0 ? "09:30" : "14:00",
            endTime: i % 2 === 0 ? "12:30" : "17:00",
            maxMarks: new Decimal(plan.maxMarks),
            passingMarks: new Decimal(plan.passingMarks),
            invigilatorTeacherId: teacher.id,
          },
        });

        if (plan.enterMarks) {
          const secStudents = students.filter((st) => st.sectionId === sec.id);
          const resultRows = secStudents.map((st, sIdx) => {
            const isAbsent = !st.isLowAttender && rng() < 0.03;
            let rawMarks: number | null = null;
            if (!isAbsent) {
              // Give realistic upward trend from internal to midterm
              const boost = plan.exam.id === midtermExam.id ? 0.05 : 0;
              const baseRatio = st.isLowAttender
                ? 0.28 + rng() * 0.32
                : sIdx === 0 && st.admissionNumber === "ADM-2026-0001"
                  ? 0.84 + boost + rng() * 0.08
                  : 0.45 + boost + rng() * 0.48;
              rawMarks = Math.min(plan.maxMarks, Math.max(0, Math.round(baseRatio * plan.maxMarks)));
            }
            const computed = computeExamResult({
              marksObtained: rawMarks,
              maxMarks: plan.maxMarks,
              passingMarks: plan.passingMarks,
              isAbsent,
              gradeBands: bands,
              gpaEnabled: true,
            });
            return {
              examSubjectId: examSub.id,
              studentId: st.id,
              marksObtained: rawMarks !== null ? new Decimal(rawMarks) : null,
              isAbsent,
              percentage: computed.percentage !== null ? new Decimal(computed.percentage) : null,
              grade: computed.grade,
              gradePoint: computed.gradePoint !== null ? new Decimal(computed.gradePoint) : null,
              passed: computed.passed,
              status: plan.publish ? ResultStatus.PUBLISHED : ResultStatus.DRAFT,
              enteredById: teacher.userId,
              publishedAt: plan.publish ? dateOnly(plan.exam.id === internalExam.id ? "2026-09-28" : "2026-11-24") : null,
              remarks: isAbsent ? "Medical absence recorded" : rawMarks === 0 ? "Zero marks scored" : null,
            };
          });
          await prisma.examResult.createMany({ data: resultRows });
        }
      }
    }

    // Add a couple of draft results on Final exam (NOT published — students must not see them)
    const firstFinalSub = await prisma.examSubject.findFirst({
      where: { examId: finalExam.id, sectionId: sections[0].id },
    });
    if (firstFinalSub) {
      const demoStudent = students[0];
      await prisma.examResult.create({
        data: {
          examSubjectId: firstFinalSub.id,
          studentId: demoStudent.id,
          marksObtained: new Decimal("91"),
          isAbsent: false,
          percentage: new Decimal("91.00"),
          grade: "A+",
          gradePoint: new Decimal("10.00"),
          passed: true,
          status: ResultStatus.DRAFT,
          enteredById: teachers[0].userId,
          remarks: "Awaiting admin publication",
        },
      });
    }
    console.log("[seed] Exams & results complete.");
  }

  // --------------------------------------------------------------------------
  // 14. Fee Structures, Invoices & Payments (Decimal-safe)
  // --------------------------------------------------------------------------
  const existingInvoices = await prisma.invoice.count();
  if (existingInvoices === 0) {
    const tuitionEng = await prisma.feeStructure.create({
      data: {
        name: "Semester Tuition Fee — Engineering",
        category: FeeCategory.TUITION,
        academicTermId: term1.id,
        amount: new Decimal("45000.00"),
        dueDate: dateOnly("2026-10-15"),
        description: "Standard semester tuition fee for B.Tech programs.",
      },
    });
    const tuitionBba = await prisma.feeStructure.create({
      data: {
        name: "Semester Tuition Fee — BBA",
        category: FeeCategory.TUITION,
        departmentId: departments.get("BBA")!.id,
        academicTermId: term1.id,
        amount: new Decimal("32000.00"),
        dueDate: dateOnly("2026-10-15"),
        description: "Standard semester tuition fee for BBA program.",
      },
    });
    const labFee = await prisma.feeStructure.create({
      data: {
        name: "Laboratory & Computing Fee",
        category: FeeCategory.LABORATORY,
        academicTermId: term1.id,
        amount: new Decimal("6500.00"),
        dueDate: dateOnly("2026-10-15"),
        description: "Lab consumables, workstation maintenance, and licensing.",
      },
    });
    const examFee = await prisma.feeStructure.create({
      data: {
        name: "Term Examination Fee",
        category: FeeCategory.EXAMINATION,
        academicTermId: term1.id,
        amount: new Decimal("2500.00"),
        dueDate: dateOnly("2026-12-30"),
        description: "Term 1 internal, midterm, and semester examination fee.",
      },
    });
    const libraryFee = await prisma.feeStructure.create({
      data: {
        name: "Library & Digital Resources Fee",
        category: FeeCategory.LIBRARY,
        academicTermId: term1.id,
        amount: new Decimal("2000.00"),
        dueDate: dateOnly("2026-10-15"),
        description: "Annual access to institutional library and journals.",
      },
    });

    const methods: PaymentMethod[] = [PaymentMethod.UPI, PaymentMethod.BANK_TRANSFER, PaymentMethod.CASH, PaymentMethod.CARD];
    let paySeq = 1;
    const nowRef = dateOnly("2026-12-25");

    for (let i = 0; i < students.length; i++) {
      const st = students[i];
      const isBba = st.deptCode === "BBA";
      const tuition = isBba ? tuitionBba : tuitionEng;
      const invItems = [
        { feeStructureId: tuition.id, description: tuition.name, category: FeeCategory.TUITION, quantity: 1, unitPrice: tuition.amount.toFixed(2) },
        { feeStructureId: labFee.id, description: labFee.name, category: FeeCategory.LABORATORY, quantity: 1, unitPrice: isBba ? "2500.00" : labFee.amount.toFixed(2) },
        { feeStructureId: libraryFee.id, description: libraryFee.name, category: FeeCategory.LIBRARY, quantity: 1, unitPrice: libraryFee.amount.toFixed(2) },
        { feeStructureId: examFee.id, description: examFee.name, category: FeeCategory.EXAMINATION, quantity: 1, unitPrice: examFee.amount.toFixed(2) },
      ];

      const discount = i % 15 === 0 ? "2500.00" : "0.00";
      // Deterministic distribution: 55% paid, 25% partial, 12% overdue unpaid, 8% upcoming unpaid
      const bucket = i % 100;
      const dueDateIso = i === 0 ? "2027-01-15" : bucket >= 80 && bucket < 92 ? "2026-11-15" : "2027-01-15";
      const summary = calculateInvoiceBalance({
        items: invItems,
        discountAmount: discount,
        netPaidAmount: "0.00",
        dueDate: dueDateIso,
        now: nowRef,
      });

      const inv = await prisma.invoice.create({
        data: {
          invoiceNumber: `INV-2026-${String(i + 1).padStart(5, "0")}`,
          studentId: st.id,
          academicTermId: term1.id,
          subtotal: new Decimal(summary.subtotal),
          discountAmount: new Decimal(summary.discountAmount),
          totalAmount: new Decimal(summary.totalAmount),
          paidAmount: new Decimal("0.00"),
          balanceAmount: new Decimal(summary.totalAmount),
          dueDate: dateOnly(dueDateIso),
          status: summary.status,
          items: {
            create: invItems.map((it) => ({
              feeStructureId: it.feeStructureId,
              description: it.description,
              category: it.category,
              quantity: it.quantity,
              unitPrice: new Decimal(it.unitPrice),
              lineTotal: new Decimal(it.unitPrice).times(it.quantity),
            })),
          },
        },
      });

      // Determine payment
      const totalDec = new Decimal(summary.totalAmount);
      let payAmount = new Decimal("0.00");
      if (i === 0) {
        // Demo student has partial payment so they see balance + receipt immediately
        payAmount = new Decimal("30000.00");
      } else if (bucket < 55) {
        payAmount = totalDec;
      } else if (bucket < 80) {
        payAmount = totalDec.times(0.5 + (i % 3) * 0.1).toDecimalPlaces(0);
      }

      if (payAmount.gt(0)) {
        const payMonth = String(7 + (i % 6)).padStart(2, "0"); // Jul..Dec 2026
        const payDay = String(5 + (i % 20)).padStart(2, "0");
        const paidAt = dateOnly(`2026-${payMonth}-${payDay}`);
        const receiptNumber = `RCP-2026-${String(paySeq++).padStart(5, "0")}`;
        const payment = await prisma.payment.create({
          data: {
            receiptNumber,
            idempotencyKey: `seed-pay-${inv.invoiceNumber}`,
            studentId: st.id,
            amount: payAmount,
            method: methods[i % methods.length],
            referenceNumber: `TXN${202600000 + paySeq * 137}`,
            paidAt,
            recordedById: adminUser.id,
            notes: payAmount.eq(totalDec) ? "Full semester fee settlement" : "Partial fee installment",
          },
        });
        await prisma.paymentAllocation.create({
          data: {
            paymentId: payment.id,
            invoiceId: inv.id,
            amount: payAmount,
          },
        });
        const updatedSummary = calculateInvoiceBalance({
          items: invItems,
          discountAmount: discount,
          netPaidAmount: payAmount.toFixed(2),
          dueDate: dueDateIso,
          now: nowRef,
        });
        await prisma.invoice.update({
          where: { id: inv.id },
          data: {
            paidAmount: new Decimal(updatedSummary.paidAmount),
            balanceAmount: new Decimal(updatedSummary.balanceAmount),
            status: updatedSummary.status,
          },
        });
      }
    }
    console.log("[seed] Fee structures, invoices & payments complete.");
  }

  // --------------------------------------------------------------------------
  // 15. Announcements & Persistent Notifications
  // --------------------------------------------------------------------------
  const existingAnn = await prisma.announcement.count();
  if (existingAnn === 0) {
    await prisma.announcement.createMany({
      data: [
        {
          title: "Term 1 Semester Final Examination Schedule Published",
          content: "The finalized timetable for Term 1 Semester Final Examinations (Jan 8–20, 2027) is now live. Students are advised to carry their printed DHASARA ID cards and report 20 minutes prior to the session.",
          audience: AnnouncementAudience.ALL,
          status: AnnouncementStatus.PUBLISHED,
          priority: AnnouncementPriority.HIGH,
          authorId: adminUser.id,
          publishedAt: dateOnly("2026-12-18"),
        },
        {
          title: "Faculty Marks Submission Deadline — Jan 28, 2027",
          content: "All faculty members are requested to complete draft marks entry for upcoming final examinations within 8 days of each exam session to facilitate timely verification and publication.",
          audience: AnnouncementAudience.TEACHERS,
          status: AnnouncementStatus.PUBLISHED,
          priority: AnnouncementPriority.NORMAL,
          authorId: adminUser.id,
          publishedAt: dateOnly("2026-12-20"),
        },
        {
          title: "Midterm Results Now Available on Student Portal",
          content: "Term 1 Midterm Examination results have been verified and published. Students can review subject-wise grades and download printable PDF report cards from the Results module.",
          audience: AnnouncementAudience.STUDENTS,
          status: AnnouncementStatus.PUBLISHED,
          priority: AnnouncementPriority.NORMAL,
          authorId: adminUser.id,
          publishedAt: dateOnly("2026-11-24"),
        },
        {
          title: "Reminder: Pending Term 1 Fee Balance Clearance",
          content: "Students with outstanding or partially paid invoices are kindly requested to clear dues before the upcoming final examination window. Receipts are generated instantly upon payment confirmation.",
          audience: AnnouncementAudience.STUDENTS,
          status: AnnouncementStatus.PUBLISHED,
          priority: AnnouncementPriority.HIGH,
          authorId: adminUser.id,
          publishedAt: dateOnly("2026-12-22"),
        },
        {
          title: "Campus Annual Tech & Innovation Symposium 2027",
          content: "Draft announcement for the upcoming inter-department symposium scheduled for February 2027.",
          audience: AnnouncementAudience.ALL,
          status: AnnouncementStatus.DRAFT,
          priority: AnnouncementPriority.LOW,
          authorId: adminUser.id,
        },
      ],
    });
  }

  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        { userId: adminUser.id, type: NotificationType.LOW_ATTENDANCE, title: "Low attendance alerts active", message: "12 students are currently below the 75% attendance threshold and flagged for advisory follow-up.", linkUrl: "/admin/reports" },
        { userId: adminUser.id, type: NotificationType.PAYMENT_RECEIVED, title: "Recent fee collection synced", message: "Term 1 payment ledger reconciled across all 120 student invoices.", linkUrl: "/admin/fees" },
        { userId: adminUser.id, type: NotificationType.EXAM_SCHEDULE, title: "Final exams begin Jan 8", message: "15 subject examination sessions are scheduled for Term 1 Final Examination.", linkUrl: "/admin/exams" },
        { userId: teachers[0].userId, type: NotificationType.ANNOUNCEMENT, title: "Faculty marks submission reminder", message: "Draft marks entry is enabled for your assigned subjects in Term 1 Finals.", linkUrl: "/teacher/marks" },
        { userId: teachers[0].userId, type: NotificationType.EXAM_SCHEDULE, title: "Invigilation schedule posted", message: "You are assigned to CS101 examinations for CSE-Y1-A and CSE-Y1-B.", linkUrl: "/teacher/exams" },
        { userId: students[0].userId, type: NotificationType.RESULT_PUBLISHED, title: "Midterm results published", message: "Your Term 1 Midterm Examination results are now available to view and download.", linkUrl: "/student/results" },
        { userId: students[0].userId, type: NotificationType.FEE_DUE, title: "Remaining fee balance reminder", message: "A partial payment of ₹30,000.00 has been recorded. Please review your remaining balance.", linkUrl: "/student/fees" },
        { userId: students[0].userId, type: NotificationType.EXAM_SCHEDULE, title: "Term 1 Final Exam schedule", message: "Semester Final Examinations start on 08 Jan 2027. Review your exam timetable.", linkUrl: "/student/exams" },
      ],
    });
  }

  const existingLogs = await prisma.auditLog.count();
  if (existingLogs === 0) {
    await prisma.auditLog.createMany({
      data: [
        { actorId: adminUser.id, actorRole: "ADMIN", action: "EXAM_PUBLISHED", entityType: "Exam", summary: "Published Term 1 Midterm Examination results for all sections." },
        { actorId: adminUser.id, actorRole: "ADMIN", action: "ANNOUNCEMENT_PUBLISHED", entityType: "Announcement", summary: "Published Term 1 Semester Final Examination Schedule announcement." },
        { actorId: adminUser.id, actorRole: "ADMIN", action: "SETTINGS_UPDATED", entityType: "InstitutionSettings", summary: "Configured INR currency, Asia/Kolkata timezone, and 75% attendance threshold." },
        { actorId: adminUser.id, actorRole: "ADMIN", action: "SYSTEM_SEED", entityType: "System", summary: "Initialized DHASARA Academy dataset (120 students, 12 teachers, 4 departments)." },
      ],
    });
  }

  console.log("[seed] ✅ DHASARA seed completed successfully!");
  console.log("[seed] Demo Accounts (LOCAL DEV ONLY):");
  console.log("  ADMIN   -> admin@dhasara.example   / Admin@Demo2027!");
  console.log("  TEACHER -> teacher@dhasara.example / Teacher@Demo2027!");
  console.log("  STUDENT -> student@dhasara.example / Student@Demo2027!");
}

main()
  .catch((err) => {
    console.error("[seed] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

