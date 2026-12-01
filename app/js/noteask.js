/* 오답노트 카드에서 그 자리에서 문제에 대해 더 질문하기 */
import { callClaude, buildSystem, imageBlock, cleanReply } from "./claude.js";

function dataUrlToBlob(u) {
  const [head, b64] = u.split(","), type = /data:([^;]+)/.exec(head)?.[1] || "image/jpeg", bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type });
}

/** 저장된 문제 n과 지금까지의 질문·답을 바탕으로 새 질문 q에 답함. 답 글을 돌려줌 */
export async function askMore(n, q) {
  const qa = (n.qa || []).filter(x => x.q && x.a), prob = (n.tr || n.text || "").trim();
  const head = `[문제]\n${prob || "(사진 참고)"}\n\n[질문]\n`;
  const content = [];
  if (!prob && n.img) content.push(await imageBlock(dataUrlToBlob(n.img))); // 글로 옮긴 문제가 없을 때만 사진을 보냄
  content.push({ type: "text", text: head + (qa.length ? qa[0].q : q) });
  const msgs = [{ role: "user", content }];
  qa.forEach((x, i) => { msgs.push({ role: "assistant", content: x.a }); if (qa[i + 1]) msgs.push({ role: "user", content: qa[i + 1].q }) });
  if (qa.length) msgs.push({ role: "user", content: q });
  const text = await callClaude(msgs, undefined, buildSystem() + "\n이 대화는 이미 시작되었다. JSON 없이 평문으로만 답한다.");
  return cleanReply(text);
}
