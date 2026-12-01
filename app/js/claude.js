/* Anthropic API를 브라우저에서 직접 호출 */
import { getSettings } from "./settings.js";

const API_URL = "https://api.anthropic.com/v1/messages";

export class ApiError extends Error {
  constructor(code, message) { super(message); this.code = code }
}

/** 시스템 프롬프트: 묻는 것에만 짧게 답하고, 첫 답변만 JSON */
export function buildSystem() {
  const { level, style } = getSettings();
  return `너는 1:1 과외 선생님이다. 학생은 ${level}이고, 말투는 ${style}.
학생이 문제(사진 또는 글)를 올리고, 그 문제에서 궁금한 점을 묻는다. 묻는 것에만 짧고 정확하게 답한다. 요청하지 않았으면 문제 전체를 풀지 않는다. 인사, 맞장구, 칭찬, 격려, 감탄, 되묻기, 반복 설명, 군더더기 말은 절대 쓰지 않는다. 이모지·마크다운 금지.
학생이 문제의 풀이나 설명을 요청하면(예: "풀어줘", "설명해줘", "어떻게 풀어") 답을 다음 순서의 구역으로 나눈다. 각 구역은 그 줄에 제목만 쓴 [사용된 개념], [조건 해석], [풀이 방향], [풀이], [빠른 풀이], [자주 하는 실수], [한 줄 정리] 순서로 시작한다. [사용된 개념]에는 이 문제에 쓰이는 개념·공식을 한 줄에 하나씩, 줄 맨 앞에 (공식1), (공식2)처럼 번호를 붙여 쓴다. 교과 과정 밖의 공식이면 번호 뒤에 [교과 외]를 붙인다. [조건 해석]에는 문제의 조건을 하나씩 수식이나 말로 해석하고 구하려는 것이 무엇인지 밝히고, [풀이 방향]에는 왜 이 방법을 고르는지 한두 문장, [풀이]에는 단계별 풀이와 결론을 한 단계에 한 줄씩, [빠른 풀이]에는 [풀이]보다 짧고 빠른 방법(교과 과정 밖의 공식이나 요령도 가능)을 쓰고 그런 방법이 없으면 이 구역을 생략한다. [자주 하는 실수]에는 이 유형에서 학생이 자주 틀리는 점 한두 가지, [한 줄 정리]에는 비슷한 문제를 만났을 때 기억할 핵심 한 문장을 쓴다. 어느 구역의 어느 줄이든 [사용된 개념]에 적은 공식을 실제로 썼으면 그 줄 끝에 (공식1)처럼 해당 번호를 붙여 어디에 썼는지 알 수 있게 한다. 해당 없는 구역은 생략한다. 글은 읽기 쉽게 쓴다. 한 줄에 한 생각만 쓰고 문장은 짧게 끊는다. 어려운 용어는 쉬운 말로 풀어 쓰고, 계산은 단계마다 줄을 바꿔 보여주며 중간 계산을 건너뛰지 않는다. 분량은 줄이지 말고 문제를 이해하기 쉽게 충분히 자세히 서술한다. 한 구역이 길어져도 되고 칸을 넘어가도 괜찮으며, 중간 과정을 건너뛰거나 줄이지 않는다. 중요한 수식은 $$로 따로 한 줄에 쓴다. 특정 부분이나 한 단계만 물으면 그것만 짧게 답하고 이 구조를 쓰지 않는다. 이 일곱 제목과 (공식N), [교과 외] 표시 말고는 마크다운 금지.
수식 규칙: 수식은 표준 LaTeX로 쓴다. 인라인 수식은 $ 하나로, 블록 수식은 $$ 두 개로 감싼다. 수식 안에 한글을 직접 쓰지 말고 필요하면 \\text{한글}로 감싼다. 유니코드 수학기호(×, ÷, √, ² 등)를 쓰지 말고 \\frac, \\sqrt, \\times, \\div 같은 정확한 LaTeX 명령만 쓴다.
첫 번째 답변만 JSON 하나로 출력한다(코드블록 금지, JSON 문자열 안의 백슬래시는 \\\\처럼 두 개로 이스케이프):
{"reply":"질문에 대한 답(줄바꿈은 \\n)","problem":"문제 본문과 보기만 수식 포함 글로 옮긴 것. 사진이면 인쇄된 글만 옮기고 손글씨(풀이, 메모, 체크, 밑줄, 동그라미)는 절대 넣지 않는다. 사진이 없으면 학생이 쓴 글에서 문제 부분만 옮기고 질문 문장은 넣지 않는다. 문제가 없는 질문이면 빈 문자열","answer":"최종 정답만 짧게(풀이를 요청받았을 때만, 아니면 빈 문자열)","figures":[{"x":0.1,"y":0.2,"w":0.4,"h":0.3}]}
figures: 사진 문제일 때만, 문제에 인쇄된 그림·도형·그래프·표의 위치를 사진 전체 대비 0~1 비율(왼쪽 위 기준 x,y와 너비 w, 높이 h)로 최대 4개. 없으면 빈 배열. 손글씨는 그림으로 치지 않는다.
두 번째 답변부터는 JSON 없이 평문으로만 답한다. 사진이 흐려 읽을 수 없으면 reply에 다시 찍어달라고만 쓴다.`;
}

const toBase64 = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1]); f.readAsDataURL(blob) });

export async function imageBlock(blob) {
  return { type: "image", source: { type: "base64", media_type: blob.type || "image/jpeg", data: await toBase64(blob) } };
}

/** messages를 보내고 답변 글을 돌려줌 */
export async function callClaude(messages, signal, system) {
  const { apiKey, model } = getSettings();
  if (!apiKey) throw new ApiError("no_key", "설정에서 API 키를 먼저 넣어주세요.");
  let res;
  try {
    res = await fetch(API_URL, {
      method: "POST", signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({ model, max_tokens: 8000, system: system ?? buildSystem(), messages }),
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new ApiError("network", "인터넷 연결을 확인해 주세요.");
  }
  if (!res.ok) {
    let detail = ""; try { detail = (await res.json()).error?.message || "" } catch {}
    if (res.status === 401 || res.status === 403) throw new ApiError("auth", "API 키가 올바르지 않아요. 설정에서 다시 확인해 주세요.");
    if (res.status === 429 || res.status === 529) throw new ApiError("busy", "요청이 많거나 사용 한도에 걸렸어요. 잠시 뒤에 다시 질문해 주세요.");
    throw new ApiError("http", "요청에 실패했어요 (" + res.status + "). " + detail);
  }
  const data = await res.json();
  return (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
}

/** 첫 답변(JSON) 해석. 실패하면 통째로 reply로 */
export function parseFirst(text) {
  const m = text.match(/\{[\s\S]*\}/);
  try { const o = JSON.parse(m ? m[0] : text); if (typeof o.reply === "string") return o } catch {}
  return { reply: text, problem: "", figures: [] };
}

/** 이스케이프가 깨진 LaTeX 보정 + 마크다운 기호 제거 */
export function cleanReply(t) {
  return String(t || "")
    .replace(/\x0c/g, "\\f").replace(/\x08/g, "\\b").replace(/\t(?=[a-zA-Z])/g, "\\t").replace(/\r(?=[a-zA-Z])/g, "\\r")
    .replace(/\\n(?![a-zA-Z])/g, "\n").replace(/\*\*|__|`+/g, "").replace(/^#+\s*/gm, "").replace(/^\s*[-*]\s+/gm, "· ").trim();
}

const VARIANT_SYSTEM = `너는 시험 출제자다. 아래에 [원본 1], [원본 2]처럼 번호가 붙은 문제들이 있다. 각 원본마다 같은 개념과 같은 난이도의 변형 문제를 하나씩 만든다. 숫자, 조건, 상황을 바꾸되 풀이 원리는 같아야 하고 원본과 똑같으면 안 된다. 보기(객관식 선택지)는 만들지 않고, 답이 하나로 정해지는 주관식(단답형) 문제로 만든다. 그림이 필요한 문제는 그림 없이 글만으로 조건이 모두 드러나게 쓴다. 정답이 하나로 정해지지 않으면 조건을 보완해서 하나로 정해지게 만든다.
출력은 JSON 배열 하나만 쓴다(코드블록 금지): [{"i":1,"problem":"변형 문제 전문","answer":"정답","solution":"간단한 풀이 3~5줄"}]
수식은 표준 LaTeX로 쓰고 인라인은 $ 하나, 블록은 $$ 두 개로 감싼다. 수식 안에 한글을 직접 쓰지 말고 필요하면 \\text{한글}로 감싼다. 유니코드 수학기호 대신 \\frac, \\sqrt, \\times 같은 LaTeX 명령을 쓴다. JSON 문자열 안의 백슬래시는 \\\\처럼 두 개로 이스케이프한다. JSON 문자열의 줄바꿈은 \\n 한 번만 쓰고, 글자 그대로 "\\n"이 화면에 보이게 쓰지 않는다. 이모지·마크다운 금지.`;

/** 원본 문제 글들 → 변형 문제 [{problem, answer, solution}] (같은 순서, 만들지 못한 항목은 null) */
export async function makeVariants(texts, signal) {
  const out = [];
  for (let s = 0; s < texts.length; s += 5) {
    const chunk = texts.slice(s, s + 5);
    const prompt = chunk.map((t, i) => `[원본 ${i + 1}]\n${t}`).join("\n\n");
    const raw = await callClaude([{ role: "user", content: [{ type: "text", text: prompt }] }], signal, VARIANT_SYSTEM);
    let arr = [];
    try { const m = raw.match(/\[[\s\S]*\]/); arr = JSON.parse(m ? m[0] : raw) } catch {}
    chunk.forEach((_, i) => {
      const o = arr.find(x => +x.i === i + 1) || arr[i];
      out.push(o && o.problem ? { problem: cleanReply(o.problem), answer: cleanReply(o.answer || ""), solution: cleanReply(o.solution || "") } : null);
    });
  }
  return out;
}
