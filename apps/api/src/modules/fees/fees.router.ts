import { Router } from "express";
import Decimal from "decimal.js";
import {
  feeStructureSchema,
  createInvoiceSchema,
  generateInvoicesSchema,
  recordPaymentSchema,
  reversePaymentSchema,
  calculateInvoiceBalance,
  buildCsv,
} from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { AppError, paginateParams, paginatedResponse, parseDateOnly, formatDateISO } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { createNotificationsForUsers } from "../../lib/notify";
import { streamPaymentReceiptPdf } from "../../lib/pdf";
import { requireAuth, requireRoles } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const feesRouter = Router();
feesRouter.use(requireAuth);

// ---------------- Fee Structures ----------------
feesRouter.get("/structures", requireRoles("ADMIN"), async (_req, res, next) => {
  try {
    const items = await prisma.feeStructure.findMany({
      include: {
        department: { select: { id: true, code: true, name: true } },
        class: { select: { id: true, code: true, name: true } },
        academicTerm: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

feesRouter.post("/structures", requireRoles("ADMIN"), validateBody(feeStructureSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const item = await prisma.feeStructure.create({
      data: {
        name: body.name,
        category: body.category,
        departmentId: body.departmentId || null,
        classId: body.classId || null,
        academicTermId: body.academicTermId,
        amount: new Decimal(body.amount),
        dueDate: parseDateOnly(body.dueDate),
        description: body.description ?? null,
        isActive: body.isActive,
      },
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Invoices ----------------
feesRouter.get("/invoices", async (req, res, next) => {
  try {
    if (req.auth!.role === "TEACHER") return next(AppError.forbidden());
    const { page, pageSize, skip, take } = paginateParams(Number(req.query.page), Number(req.query.pageSize));
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const status = typeof req.query.status === "string" && req.query.status !== "ALL" ? req.query.status : undefined;

    const where: import("@prisma/client").Prisma.InvoiceWhereInput = {};
    if (req.auth!.role === "STUDENT") {
      where.studentId = req.auth!.studentId ?? "__none__";
    }
    if (status) where.status = status as import("@prisma/client").InvoiceStatus;
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: "insensitive" } },
        { student: { fullName: { contains: search, mode: "insensitive" } } },
        { student: { admissionNumber: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take,
        orderBy: { issuedAt: "desc" },
        include: {
          student: {
            select: {
              id: true,
              admissionNumber: true,
              fullName: true,
              department: { select: { code: true } },
              class: { select: { code: true, name: true } },
              section: { select: { name: true } },
            },
          },
          academicTerm: { select: { id: true, name: true } },
          items: true,
          allocations: {
            include: {
              payment: {
                select: {
                  id: true,
                  receiptNumber: true,
                  amount: true,
                  method: true,
                  paidAt: true,
                  isReversed: true,
                },
              },
            },
          },
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    res.json(paginatedResponse(items, total, page, pageSize));
  } catch (err) {
    next(err);
  }
});

// Create single invoice (Admin only)
feesRouter.post("/invoices", requireRoles("ADMIN"), validateBody(createInvoiceSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const student = await prisma.student.findUnique({ where: { id: body.studentId } });
    if (!student) return next(AppError.notFound("Student not found"));

    const summary = calculateInvoiceBalance({
      items: body.items,
      discountAmount: body.discountAmount,
      netPaidAmount: "0.00",
      dueDate: body.dueDate,
    });

    const seq = await prisma.invoice.count();
    const invoiceNumber = `INV-${new Date().getUTCFullYear()}-${String(seq + 1).padStart(5, "0")}-${Math.floor(10 + Math.random() * 89)}`;

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        studentId: body.studentId,
        academicTermId: body.academicTermId,
        subtotal: new Decimal(summary.subtotal),
        discountAmount: new Decimal(summary.discountAmount),
        totalAmount: new Decimal(summary.totalAmount),
        paidAmount: new Decimal("0.00"),
        balanceAmount: new Decimal(summary.balanceAmount),
        dueDate: parseDateOnly(body.dueDate),
        status: summary.status,
        notes: body.notes ?? null,
        items: {
          create: body.items.map((it: { description: string; category: import("@prisma/client").FeeCategory; quantity: number; unitPrice: string }) => ({
            description: it.description,
            category: it.category,
            quantity: it.quantity,
            unitPrice: new Decimal(it.unitPrice),
            lineTotal: new Decimal(it.unitPrice).times(it.quantity),
          })),
        },
      },
      include: { items: true, student: { select: { id: true, fullName: true, userId: true } } },
    });

    createNotificationsForUsers({
      userIds: [invoice.student.userId],
      type: "FEE_DUE",
      title: `New fee invoice issued (${invoice.invoiceNumber})`,
      message: `An invoice for ${summary.totalAmount} due on ${body.dueDate} has been issued.`,
      linkUrl: "/student/fees",
    }).catch(() => {});

    res.status(201).json({ data: invoice });
  } catch (err) {
    next(err);
  }
});

// Bulk generate invoices from a FeeStructure
feesRouter.post("/invoices/generate", requireRoles("ADMIN"), validateBody(generateInvoicesSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const structure = await prisma.feeStructure.findUnique({ where: { id: body.feeStructureId } });
    if (!structure) return next(AppError.notFound("Fee structure not found"));

    const studentWhere: import("@prisma/client").Prisma.StudentWhereInput = { archivedAt: null, status: "ACTIVE" };
    if (body.studentIds?.length) studentWhere.id = { in: body.studentIds };
    else if (body.sectionId) studentWhere.sectionId = body.sectionId;
    else if (body.classId) studentWhere.classId = body.classId;
    else if (structure.classId) studentWhere.classId = structure.classId;
    else if (structure.departmentId) studentWhere.departmentId = structure.departmentId;

    const students = await prisma.student.findMany({ where: studentWhere, select: { id: true, userId: true } });
    if (students.length === 0) return next(AppError.badRequest("No matching active students found."));

    const dueIso = body.dueDate ?? formatDateISO(structure.dueDate)!;
    const summary = calculateInvoiceBalance({
      items: [{ unitPrice: structure.amount.toFixed(2), quantity: 1 }],
      discountAmount: body.discountAmount,
      netPaidAmount: "0.00",
      dueDate: dueIso,
    });

    const baseSeq = await prisma.invoice.count();
    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < students.length; i++) {
        await tx.invoice.create({
          data: {
            invoiceNumber: `INV-${new Date().getUTCFullYear()}-${String(baseSeq + i + 1).padStart(5, "0")}-${Math.floor(10 + Math.random() * 89)}`,
            studentId: students[i].id,
            academicTermId: structure.academicTermId,
            subtotal: new Decimal(summary.subtotal),
            discountAmount: new Decimal(summary.discountAmount),
            totalAmount: new Decimal(summary.totalAmount),
            paidAmount: new Decimal("0.00"),
            balanceAmount: new Decimal(summary.balanceAmount),
            dueDate: parseDateOnly(dueIso),
            status: summary.status,
            items: {
              create: {
                feeStructureId: structure.id,
                description: structure.name,
                category: structure.category,
                quantity: 1,
                unitPrice: structure.amount,
                lineTotal: structure.amount,
              },
            },
          },
        });
      }
    });

    res.status(201).json({ data: { createdCount: students.length } });
  } catch (err) {
    next(err);
  }
});

// ---------------- Payments (Atomic + Idempotent) ----------------
feesRouter.get("/payments", async (req, res, next) => {
  try {
    if (req.auth!.role === "TEACHER") return next(AppError.forbidden());
    const { page, pageSize, skip, take } = paginateParams(Number(req.query.page), Number(req.query.pageSize));
    const where: import("@prisma/client").Prisma.PaymentWhereInput = {};
    if (req.auth!.role === "STUDENT") {
      where.studentId = req.auth!.studentId ?? "__none__";
    }
    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take,
        orderBy: { paidAt: "desc" },
        include: {
          student: { select: { id: true, admissionNumber: true, fullName: true } },
          recordedBy: { select: { id: true, fullName: true } },
          allocations: { include: { invoice: { select: { id: true, invoiceNumber: true } } } },
          reversals: true,
        },
      }),
      prisma.payment.count({ where }),
    ]);

    res.json(paginatedResponse(items, total, page, pageSize));
  } catch (err) {
    next(err);
  }
});

feesRouter.post("/payments", requireRoles("ADMIN"), validateBody(recordPaymentSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const payAmount = new Decimal(body.amount);

    // Prevent duplicate payment submissions via idempotencyKey
    const existingPay = await prisma.payment.findUnique({ where: { idempotencyKey: body.idempotencyKey } });
    if (existingPay) {
      return next(AppError.conflict("Duplicate payment submission detected (idempotency key already used)."));
    }

    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: body.invoiceId },
        include: { items: true, student: { select: { id: true, userId: true, fullName: true, admissionNumber: true } } },
      });
      if (!invoice) throw AppError.notFound("Invoice not found.");
      if (invoice.status === "CANCELLED") throw AppError.badRequest("Cannot record payment for a cancelled invoice.");

      const currentBalance = new Decimal(invoice.balanceAmount);
      if (payAmount.gt(currentBalance)) {
        throw AppError.badRequest(
          `Payment amount (${payAmount.toFixed(2)}) exceeds remaining balance (${currentBalance.toFixed(2)}).`,
        );
      }

      const count = await tx.payment.count();
      const receiptNumber = `RCP-${new Date().getUTCFullYear()}-${String(count + 1).padStart(5, "0")}-${Math.floor(10 + Math.random() * 89)}`;

      const payment = await tx.payment.create({
        data: {
          receiptNumber,
          idempotencyKey: body.idempotencyKey,
          studentId: invoice.studentId,
          amount: payAmount,
          method: body.method,
          referenceNumber: body.referenceNumber || null,
          notes: body.notes || null,
          paidAt: body.paidAt ? new Date(body.paidAt) : new Date(),
          recordedById: req.auth!.id,
        },
      });

      await tx.paymentAllocation.create({
        data: {
          paymentId: payment.id,
          invoiceId: invoice.id,
          amount: payAmount,
        },
      });

      // Recompute authoritative balance from all non-reversed allocations
      const activeAllocs = await tx.paymentAllocation.findMany({
        where: { invoiceId: invoice.id, payment: { isReversed: false } },
        select: { amount: true },
      });
      const totalPaid = activeAllocs.reduce((acc, a) => acc.plus(new Decimal(a.amount)), new Decimal(0));

      const summary = calculateInvoiceBalance({
        items: invoice.items.map((it) => ({ unitPrice: it.unitPrice.toFixed(2), quantity: it.quantity })),
        discountAmount: invoice.discountAmount.toFixed(2),
        netPaidAmount: totalPaid.toFixed(2),
        dueDate: invoice.dueDate,
      });

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: new Decimal(summary.paidAmount),
          balanceAmount: new Decimal(summary.balanceAmount),
          status: summary.status,
        },
      });

      return { payment, updatedInvoice, student: invoice.student };
    });

    createNotificationsForUsers({
      userIds: [result.student.userId],
      type: "PAYMENT_RECEIVED",
      title: `Payment received (${result.payment.receiptNumber})`,
      message: `Your payment of ${payAmount.toFixed(2)} for invoice ${result.updatedInvoice.invoiceNumber} has been confirmed. Remaining balance: ${result.updatedInvoice.balanceAmount.toFixed(2)}.`,
      linkUrl: "/student/fees",
    }).catch(() => {});

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "PAYMENT_RECORDED",
      entityType: "Payment",
      entityId: result.payment.id,
      summary: `Recorded ${body.method} payment of ${payAmount.toFixed(2)} (${result.payment.receiptNumber}) for ${result.student.fullName}`,
      ipAddress: req.ip,
    });

    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

// Reverse payment (immutable ledger — creates PaymentReversal, never deletes Payment)
feesRouter.post("/payments/:id/reverse", requireRoles("ADMIN"), validateBody(reversePaymentSchema), async (req, res, next) => {
  try {
    const paymentId = String(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: { allocations: true },
      });
      if (!payment) throw AppError.notFound("Payment not found.");
      if (payment.isReversed) throw AppError.conflict("Payment has already been reversed.");

      await tx.payment.update({ where: { id: payment.id }, data: { isReversed: true } });
      const reversal = await tx.paymentReversal.create({
        data: {
          paymentId: payment.id,
          reason: req.body.reason,
          reversedById: req.auth!.id,
          amount: payment.amount,
        },
      });

      for (const alloc of payment.allocations) {
        const invoice = await tx.invoice.findUnique({ where: { id: alloc.invoiceId }, include: { items: true } });
        if (!invoice) continue;
        const activeAllocs = await tx.paymentAllocation.findMany({
          where: { invoiceId: invoice.id, payment: { isReversed: false } },
          select: { amount: true },
        });
        const totalPaid = activeAllocs.reduce((acc, a) => acc.plus(new Decimal(a.amount)), new Decimal(0));
        const summary = calculateInvoiceBalance({
          items: invoice.items.map((it) => ({ unitPrice: it.unitPrice.toFixed(2), quantity: it.quantity })),
          discountAmount: invoice.discountAmount.toFixed(2),
          netPaidAmount: totalPaid.toFixed(2),
          dueDate: invoice.dueDate,
        });
        await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            paidAmount: new Decimal(summary.paidAmount),
            balanceAmount: new Decimal(summary.balanceAmount),
            status: summary.status,
          },
        });
      }

      return reversal;
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "PAYMENT_REVERSED",
      entityType: "Payment",
      entityId: paymentId,
      summary: `Reversed payment (${req.body.reason})`,
      ipAddress: req.ip,
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

// Printable PDF Payment Receipt
feesRouter.get("/payments/:id/receipt", async (req, res, next) => {
  try {
    const [payment, settings] = await Promise.all([
      prisma.payment.findUnique({
        where: { id: req.params.id },
        include: {
          student: { include: { class: true, section: true } },
          allocations: { include: { invoice: true } },
        },
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);
    if (!payment) return next(AppError.notFound("Payment receipt not found."));
    if (req.auth!.role === "TEACHER") return next(AppError.forbidden());
    if (req.auth!.role === "STUDENT" && payment.studentId !== req.auth!.studentId) {
      return next(AppError.forbidden("Access denied."));
    }

    const invoice = payment.allocations[0]?.invoice;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="receipt-${payment.receiptNumber}.pdf"`);
    const doc = streamPaymentReceiptPdf({
      institutionName: settings?.institutionName ?? "DHASARA Academy",
      currency: settings?.currency ?? "INR",
      receiptNumber: payment.receiptNumber,
      paidAt: formatDateISO(payment.paidAt) ?? "",
      method: payment.method,
      referenceNumber: payment.referenceNumber,
      studentName: payment.student.fullName,
      admissionNumber: payment.student.admissionNumber,
      className: `${payment.student.class.name} - ${payment.student.section.name}`,
      invoiceNumber: invoice?.invoiceNumber ?? "—",
      amount: payment.amount.toFixed(2),
      invoiceTotal: invoice?.totalAmount.toFixed(2) ?? payment.amount.toFixed(2),
      invoiceBalance: invoice?.balanceAmount.toFixed(2) ?? "0.00",
      notes: payment.notes,
      isReversed: payment.isReversed,
    });
    doc.pipe(res);
  } catch (err) {
    next(err);
  }
});

// Export invoices CSV (Admin)
feesRouter.get("/invoices/export", requireRoles("ADMIN"), async (_req, res, next) => {
  try {
    const items = await prisma.invoice.findMany({
      include: { student: { select: { admissionNumber: true, fullName: true } } },
      orderBy: { issuedAt: "desc" },
      take: 5000,
    });
    const csv = buildCsv(
      ["Invoice No", "Admission No", "Student", "Total", "Paid", "Balance", "Due Date", "Status"],
      items.map((i) => [
        i.invoiceNumber,
        i.student.admissionNumber,
        i.student.fullName,
        i.totalAmount.toFixed(2),
        i.paidAmount.toFixed(2),
        i.balanceAmount.toFixed(2),
        formatDateISO(i.dueDate) ?? "",
        i.status,
      ]),
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="dhasara-invoices.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});
