import type { Request, Response } from "express";
import type pg from "pg";
import {createDraft,lockDraft,draftView,savedBuilds} from "./draft.js";
import { view, play } from "./hex.js";
import {mapChoices,DEFAULT_MAP} from "./mapFeatures.js";

export const practiceSchema = `CREATE TABLE IF NOT EXISTS practice_hex_314_candidate (
 world_id uuid PRIMARY KEY REFERENCES worlds(id) ON DELETE CASCADE,
 state jsonb NOT NULL
)`;
export function practice(
  db: pg.Pool,
  user: (req: Request) => Promise<{ id: string } | null>,
) {
  return async (q: Request, r: Response) => {
    const who = await user(q);
    if (!who) return r.status(401).json({ error: "请登录" });
    const id = q.params.id;
    if (
      typeof id !== "string" ||
      !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
    )
      return r.sendStatus(404);
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      const active=(await c.query("SELECT id FROM worlds WHERE id=$1 AND deleted_at IS NULL FOR UPDATE",[id])).rows[0];
      if(!active){await c.query("ROLLBACK");return r.status(404).json({error:"世界不存在或已删除"});}
      const member = (
        await c.query(
          "SELECT slot FROM clubs WHERE world_id=$1 AND user_id=$2",
          [id, who.id],
        )
      ).rows[0];
      if (!member) {
        await c.query("ROLLBACK");
        return r.status(403).json({ error: "无权进入" });
      }
      const side = member.slot;
      const write = q.method === "POST";
      if (write && q.body?.action === "start") {
        const count = (
          await c.query(
            "SELECT count(*)::int AS n FROM clubs WHERE world_id=$1",
            [id],
          )
        ).rows[0].n;
        if (count !== 2) {
          await c.query("ROLLBACK");
          return r.status(409).json({ error: "等待第二位经理加入" });
        }
        await c.query(
          "INSERT INTO practice_hex_314_candidate(world_id,state) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [id, createDraft("frontier")],
        );
      }
      let state = (
        await c.query(
          "SELECT state FROM practice_hex_314_candidate WHERE world_id=$1" +
            (write ? " FOR UPDATE" : ""),
          [id],
        )
      ).rows[0]?.state;
      if (write && q.body?.action !== "start") {
        if (!state || state.version !== q.body?.version) {
          await c.query("ROLLBACK");
          return r.status(409).json({ error: "局面已更新，请重试" });
        }
        if(state.phase==="draft"){
          try{if(q.body.action!=="draftLock")throw Error();state=lockDraft(state,side,q.body.lineup)}catch{await c.query("ROLLBACK");return r.status(422).json({error:"请选择3名首发与2名替补，锁定后不能修改"})}
        } else if (q.body.action === "again" && state.winner)
          state = createDraft((Number.isInteger(q.body.target)&&q.body.target>=0&&q.body.target<mapChoices.length?mapChoices[q.body.target]:mapChoices[(mapChoices.indexOf(state.mapId)+1)%mapChoices.length])??DEFAULT_MAP,state.version+1,savedBuilds(state));
        else {
          try {
            state = play(state, side, q.body.action, q.body.target,q.body.movePath);
          } catch {
            await c.query("ROLLBACK");
            return r
              .status(422)
              .json({ error: "行动无效，请检查回合、距离、地形和行动点" });
          }
        }
        await c.query(
          "UPDATE practice_hex_314_candidate SET state=$2 WHERE world_id=$1",
          [id, state],
        );
      }
      await c.query("COMMIT");
      return r.json(state ? state.phase==="draft"?draftView(state,side):view(state, side) : null);
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  };
}

