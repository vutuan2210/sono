import { splitEqual, splitExact, splitPercent } from "../../src/domain/split";
import { computeNet } from "../../src/domain/balance";
import { simplifyDebts, pairwiseForBill } from "../../src/domain/settle";
const net = (m: Map<string, number>) => Object.fromEntries([...m.entries()].sort());
const out: Record<string, unknown> = {};

// VD1 (đề trang 5): 300.000, A trả, chia đều A B C
const s1 = splitEqual(300000, ["A", "B", "C"], "A");
const b1 = { payerId: "A", totalAmount: 300000, shares: s1 };
out.vd1 = { shares: s1, net: net(computeNet([b1], [])), pairwise: pairwiseForBill(b1) };

// VD2 (đề): 250.000, A trả toàn bộ, A 80k B 70k C 100k
const s2 = splitExact(250000, [{ userId: "A", amount: 80000 }, { userId: "B", amount: 70000 }, { userId: "C", amount: 100000 }]);
const b2 = { payerId: "A", totalAmount: 250000, shares: s2 };
out.vd2 = { shares: s2, net: net(computeNet([b2], [])), pairwise: pairwiseForBill(b2) };

// VD3 (đề): B chuyển A 50.000 (trên VD1)
const p = [{ fromUserId: "B", toUserId: "A", amount: 50000 }];
const n3 = computeNet([b1], p);
out.vd3 = { net: net(n3), suggest: simplifyDebts(n3), billUnchanged: b1.shares };

// VD4 (đề, gợi ý tối ưu): B nợ A 50k, C nợ A 30k, A nợ D 20k => số dư ròng A +60 B -50 C -30 D +20
const n4 = new Map([["A", 60000], ["B", -50000], ["C", -30000], ["D", 20000]]);
out.vd4 = { net: net(n4), transfers: simplifyDebts(n4) };

// Làm tròn
out.equal_100k_3_payerB = splitEqual(100000, ["A", "B", "C"], "B");
out.equal_100k_3_payerNotIn = splitEqual(100000, ["A", "B", "C"], "D");
out.percent_125k = splitPercent(125000, [{ userId: "C", bp: 3333 }, { userId: "D", bp: 3333 }, { userId: "E", bp: 3334 }], "E");
out.percent_100k = splitPercent(100000, [{ userId: "A", bp: 3333 }, { userId: "B", bp: 3333 }, { userId: "C", bp: 3334 }], "A");
console.log(JSON.stringify(out));
