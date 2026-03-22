import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/credits", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const [user] = await db
      .select({ credits: usersTable.credits })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) {
      res.status(401).json({ message: "使用者不存在" });
      return;
    }

    res.json({ credits: user.credits });
  } catch (err) {
    console.error("Get credits error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/credits/transactions", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const transactions = await db
      .select({
        id: creditTransactionsTable.id,
        amount: creditTransactionsTable.amount,
        type: creditTransactionsTable.type,
        description: creditTransactionsTable.description,
        createdAt: creditTransactionsTable.createdAt,
      })
      .from(creditTransactionsTable)
      .where(eq(creditTransactionsTable.userId, userId))
      .orderBy(desc(creditTransactionsTable.createdAt))
      .limit(100);

    res.json(
      transactions.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    console.error("Get credit transactions error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
