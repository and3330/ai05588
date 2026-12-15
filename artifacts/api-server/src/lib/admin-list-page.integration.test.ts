import { test } from "node:test";
import assert from "node:assert/strict";
import { pool } from "@workspace/db";
import { listPage, selectAdminPage } from "./admin-list-page";

test("page validation and legacy compatibility",()=>{
  assert.equal(listPage({}),null);
  for(const page of ["bad","0","-1","1.5"]) assert.equal(listPage({page})?.page,1);
  assert.equal(listPage({page:"2",pageSize:500})?.size,10);
});

test("SQL pagination and all-record search/filtering, with rollback",async()=>{
  const client=await pool.connect();
  assert.equal((await client.query("SELECT current_database() AS name")).rows[0].name, "heliumdb", "development database only");
  await client.query("BEGIN");
  const tag=`paging-${crypto.randomUUID()}`;
  try {
    const ids:number[]=[];
    for(let i=0;i<23;i++){
      const result=await client.query(
        `INSERT INTO users(name,email,password_hash,is_active) VALUES($1,$2,'not-a-login',true) RETURNING id`,
        [`${tag}-${i}`,`${tag}-${i}@example.invalid`]);
      ids.push(result.rows[0].id);
      await client.query(`INSERT INTO orders(user_id,order_number,product_name,amount,status)
        VALUES($1,$2,$3,100,'pending')`,[ids.at(-1),`${tag}-${i}`,tag]);
    }
    for(const kind of ["users","orders"] as const){
      const first=(await selectAdminPage(kind,{page:1,search:tag},client))!;
      const second=(await selectAdminPage(kind,{page:2,search:tag},client))!;
      const third=(await selectAdminPage(kind,{page:3,search:tag},client))!;
      assert.equal(first.total,23);assert.equal(first.rows.length,10);
      assert.equal(first.paid,kind==="orders"?0:undefined,"paid count covers every page and only exists for orders");
      assert.equal(second.rows.length,10);assert.equal(third.rows.length,3);
      assert.equal(new Set([...first.rows,...second.rows,...third.rows].map(r=>r.id)).size,23);
      const found=(await selectAdminPage(kind,{page:1,search:`${tag}-0@example.invalid`.toUpperCase()},client))!;
      assert.equal(found.total,1,"search reaches records outside page one");
      const empty=(await selectAdminPage(kind,{page:20,search:`${tag}-absent`},client))!;
      assert.equal(empty.page,1);assert.deepEqual(empty.rows,[]);
    }
    assert.equal((await selectAdminPage("users",{page:1,search:tag,status:"inactive"},client))!.total,0);
    assert.equal((await selectAdminPage("orders",{page:1,search:tag,source:"purchase"},client))!.total,0);
    assert.equal((await selectAdminPage("orders",{page:1,search:tag,status:"paid"},client))!.total,0);
    assert.equal((await selectAdminPage("orders",{page:1,search:tag,invoice:"yes"},client))!.total,0);
    for (const [number, name, plan] of [
      [`COH${tag}`, `AI 超級主理人｜實體班 ${tag}`, null],
      [`ADD${tag}`, `學員加購課程 ${tag}`, "ai-staff-gorkbot"],
    ]) {
      await client.query("INSERT INTO orders(user_id,order_number,product_name,plan_code,amount,status) VALUES($1,$2,$3,$4,12800,'failed')",
        [ids[0],number,name,plan]);
    }
    const staff = (await selectAdminPage("orders",{page:1,search:tag,course:"ai-staff-gorkbot"},client))!;
    assert.equal(staff.total,2);
    assert.ok(staff.rows.every(r=>r.source==="order"),"storage source stays unchanged for editing");
    assert.equal((await selectAdminPage("orders",{page:1,search:tag,source:"purchase"},client))!.total,2,"course type includes cohort records");
    assert.equal((await selectAdminPage("orders",{page:1,search:tag,source:"order"},client))!.total,23,"top-ups exclude course records");
    assert.equal((await selectAdminPage("orders",{page:1,search:tag,course:"unknown"},client))!.total,23);
  }finally{await client.query("ROLLBACK");client.release();await pool.end();}
});
