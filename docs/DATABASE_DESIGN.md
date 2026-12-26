# DHASARA — Database Design

## 1. Entity Relationship Diagram

```mermaid
erDiagram
  User ||--o{ Session : has
  User ||--o| Student : profile
  User ||--o| Teacher : profile
  User ||--o{ Notification : receives
  User ||--o{ AuditLog : performs

  Department ||--o{ Class : contains
  Department ||--o{ Student : enrolls
  Department ||--o{ Teacher : employs
  AcademicYear ||--o{ AcademicTerm : divides
  AcademicYear ||--o{ Enrollment : tracks
  Class ||--o{ Section : splits
  Class ||--o{ Subject : teaches

  Student ||--o{ Guardian : has
  Student ||--o{ Enrollment : history
  Student ||--o{ AttendanceRecord : logs
  Student ||--o{ ExamResult : earns
  Student ||--o{ Invoice : billed
  Student ||--o{ Payment : pays
  Student ||--o{ Document : attaches

  Teacher ||--o{ TeacherAssignment : assigned
  Subject ||--o{ TeacherAssignment : taught
  Section ||--o{ TeacherAssignment : assigned

  AttendanceSession ||--o{ AttendanceRecord : contains
  GradeScale ||--o{ GradeBand : defines
  Exam ||--o{ ExamSubject : schedules
  ExamSubject ||--o{ ExamResult : records

  Invoice ||--o{ InvoiceItem : lines
  Invoice ||--o{ PaymentAllocation : receives
  Payment ||--o{ PaymentAllocation : allocates
  Payment ||--o{ PaymentReversal : reverses

  Classroom ||--o{ TimetableEntry : hosts
  Section ||--o{ TimetableEntry : scheduled
  Teacher ||--o{ TimetableEntry : teaches
  Subject ||--o{ TimetableEntry : period
```

## 2. Key Constraints & Indexes

- Unique `User.email`, `User.username`, `Session.tokenHash`
- Unique `Student.admissionNumber`, `Teacher.employeeId`
- Unique `[studentId, academicYearId]` on `Enrollment` (prevents duplicate active year enrollment while preserving multi-year history)
- Unique `[sectionId, subjectId, sessionDate, sessionSlot]` on `AttendanceSession` and `[sessionId, studentId]` on `AttendanceRecord`
- Unique `[examId, subjectId, sectionId]` on `ExamSubject` and `[examSubjectId, studentId]` on `ExamResult`
- Unique `Invoice.invoiceNumber`, `Payment.receiptNumber`, `Payment.idempotencyKey`
- Financial columns strictly `DECIMAL(12, 2)`
- Soft-archive timestamps (`archivedAt`) preserve historical academic & financial integrity.

