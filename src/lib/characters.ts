// 주요 요원 · 영웅 · 챔피언 (lftall-api #163) — 목업 목록 · 검색 (한글 · 영어 · 초성, 띄어쓰기 · 점 무시) · 표시 이름
// 서버 목록은 하루 1번 자동 갱신 (LoL Data Dragon · valorant-api.com · 오버워치 공식 영웅 페이지) + 관리자 「캐릭터 관리」
import { GameCharacter, GameTitle } from "./types";

/** 고를 수 있는 개수 (서버도 같은 값) */
export const MAX_CHARACTERS = 3;

/** 글자를 치기 전에 전체 목록을 펼쳐 주는 게임 (LoL 은 170개가 넘어서 글자를 쳐야 후보가 나와요) */
export const SHOW_ALL_ON_FOCUS: Record<GameTitle, boolean> = {
  "오버워치 2": true,
  발로란트: true,
  "리그 오브 레전드": false,
};

/** 화면 언어에 맞는 이름 */
export const characterName = (c: GameCharacter, locale: string) => (locale === "en" ? c.nameEn : c.name);

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

/** 비교용: 소문자 + 글자 · 숫자만 ("D.Va" → "dva", "솔저: 76" → "솔저76") */
export const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** 한글 초성만 ("키리코" → "ㅋㄹㅋ"), 한글이 아닌 글자는 그대로 */
export function choseong(s: string) {
  return Array.from(s)
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00;
      return code >= 0 && code <= 11171 ? CHO[Math.floor(code / 588)] : ch;
    })
    .join("");
}

const isJamoOnly = (s: string) => /^[ㄱ-ㅎ]+$/.test(s);

/** 검색어에 맞는 후보 — 앞에서부터 맞는 것 먼저, 그다음 중간에 들어 있는 것 (각각 원래 순서) */
export function searchCharacters(list: GameCharacter[], query: string) {
  const q = normalize(query);
  if (!q) return list;
  const keys = (c: GameCharacter) =>
    isJamoOnly(q) ? [normalize(choseong(c.name))] : [normalize(c.name), normalize(c.nameEn), normalize(c.id)];
  const starts: GameCharacter[] = [];
  const contains: GameCharacter[] = [];
  for (const c of list) {
    const k = keys(c);
    if (k.some((v) => v.startsWith(q))) starts.push(c);
    else if (k.some((v) => v.includes(q))) contains.push(c);
  }
  return [...starts, ...contains];
}

const ch = (id: string, name: string, nameEn: string): GameCharacter => ({ id, name, nameEn });

/** 목업 — 서버처럼 한국어 이름 순 (영문 이름이 먼저) */
const sortKo = (list: GameCharacter[]) =>
  [...list].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

const MOCK: Record<GameTitle, GameCharacter[]> = {
  "오버워치 2": sortKo([
    ch("dmon", "D.Mon", "D.Mon"), ch("dva", "D.Va", "D.Va"), ch("genji", "겐지", "Genji"), ch("domina", "도미나", "Domina"),
    ch("doctrine", "독트린", "Doctrine"), ch("doomfist", "둠피스트", "Doomfist"), ch("ramattra", "라마트라", "Ramattra"),
    ch("lifeweaver", "라이프위버", "Lifeweaver"), ch("reinhardt", "라인하르트", "Reinhardt"), ch("wrecking-ball", "레킹볼", "Wrecking Ball"),
    ch("roadhog", "로드호그", "Roadhog"), ch("lucio", "루시우", "Lúcio"), ch("reaper", "리퍼", "Reaper"), ch("mauga", "마우가", "Mauga"),
    ch("mercy", "메르시", "Mercy"), ch("mei", "메이", "Mei"), ch("moira", "모이라", "Moira"), ch("mizuki", "미즈키", "Mizuki"),
    ch("bastion", "바스티온", "Bastion"), ch("baptiste", "바티스트", "Baptiste"), ch("vendetta", "벤데타", "Vendetta"),
    ch("venture", "벤처", "Venture"), ch("brigitte", "브리기테", "Brigitte"), ch("sojourn", "소전", "Sojourn"),
    ch("soldier-76", "솔저: 76", "Soldier: 76"), ch("sombra", "솜브라", "Sombra"), ch("sigma", "시그마", "Sigma"),
    ch("symmetra", "시메트라", "Symmetra"), ch("sierra", "시에라", "Sierra"), ch("shion", "시온", "Shion"), ch("ana", "아나", "Ana"),
    ch("anran", "안란", "Anran"), ch("ashe", "애쉬", "Ashe"), ch("echo", "에코", "Echo"), ch("emre", "엠레", "Emre"),
    ch("orisa", "오리사", "Orisa"), ch("wuyang", "우양", "Wuyang"), ch("widowmaker", "위도우메이커", "Widowmaker"),
    ch("winston", "윈스턴", "Winston"), ch("illari", "일리아리", "Illari"), ch("zarya", "자리야", "Zarya"),
    ch("junker-queen", "정커퀸", "Junker Queen"), ch("junkrat", "정크랫", "Junkrat"), ch("jetpack-cat", "제트팩 캣", "Jetpack Cat"),
    ch("zenyatta", "젠야타", "Zenyatta"), ch("juno", "주노", "Juno"), ch("cassidy", "캐서디", "Cassidy"), ch("kiriko", "키리코", "Kiriko"),
    ch("torbjorn", "토르비욘", "Torbjörn"), ch("tracer", "트레이서", "Tracer"), ch("pharah", "파라", "Pharah"),
    ch("freja", "프레야", "Freja"), ch("hanzo", "한조", "Hanzo"), ch("hazard", "해저드", "Hazard"),
  ]),
  발로란트: sortKo([
    ch("brimstone", "브림스톤", "Brimstone"), ch("viper", "바이퍼", "Viper"), ch("omen", "오멘", "Omen"), ch("killjoy", "킬조이", "Killjoy"),
    ch("cypher", "사이퍼", "Cypher"), ch("sova", "소바", "Sova"), ch("sage", "세이지", "Sage"), ch("phoenix", "피닉스", "Phoenix"),
    ch("jett", "제트", "Jett"), ch("reyna", "레이나", "Reyna"), ch("raze", "레이즈", "Raze"), ch("breach", "브리치", "Breach"),
    ch("skye", "스카이", "Skye"), ch("yoru", "요루", "Yoru"), ch("astra", "아스트라", "Astra"), ch("kay-o", "케이/오", "KAY/O"),
    ch("chamber", "체임버", "Chamber"), ch("neon", "네온", "Neon"), ch("fade", "페이드", "Fade"), ch("harbor", "하버", "Harbor"),
    ch("gekko", "게코", "Gekko"), ch("deadlock", "데드록", "Deadlock"), ch("iso", "아이소", "Iso"), ch("clove", "클로브", "Clove"),
    ch("vyse", "바이스", "Vyse"), ch("tejo", "테호", "Tejo"), ch("waylay", "웨이레이", "Waylay"), ch("miks", "믹스", "Miks"),
  ]),
  "리그 오브 레전드": sortKo([
    ch("ahri", "아리", "Ahri"), ch("monkeyking", "오공", "Wukong"), ch("leesin", "리 신", "Lee Sin"), ch("yasuo", "야스오", "Yasuo"),
    ch("zed", "제드", "Zed"), ch("jhin", "진", "Jhin"), ch("kaisa", "카이사", "Kai'Sa"), ch("ezreal", "이즈리얼", "Ezreal"),
    ch("thresh", "쓰레쉬", "Thresh"), ch("nautilus", "노틸러스", "Nautilus"), ch("viego", "비에고", "Viego"), ch("graves", "그레이브즈", "Graves"),
    ch("azir", "아지르", "Azir"), ch("orianna", "오리아나", "Orianna"), ch("aatrox", "아트록스", "Aatrox"), ch("jax", "잭스", "Jax"),
    ch("gnar", "나르", "Gnar"), ch("rumble", "럼블", "Rumble"), ch("varus", "바루스", "Varus"), ch("xayah", "자야", "Xayah"),
    ch("rakan", "라칸", "Rakan"), ch("alistar", "알리스타", "Alistar"), ch("sejuani", "세주아니", "Sejuani"), ch("leblanc", "르블랑", "LeBlanc"),
  ]),
};

/** 목업 목록 (게임별) */
export const mockCharacters = (game: GameTitle) => MOCK[game];
