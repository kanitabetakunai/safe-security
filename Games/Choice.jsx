import React, { useState } from "react";

const STORY = [
  // 0
  {
    text: "朝、あなたは旅の準備をしている。\n今日はどこへ向かう？",
    choices: [
      { label: "北の山へ", next: 1 },
      { label: "南の海へ", next: 2 },
      { label: "町で用事を済ませる", next: 3 },
    ],
  },
  // 1 北
  {
    text: "山道を登り始めた。\nしばらくすると、獣の足跡が道を横切っている。",
    choices: [
      { label: "足跡を追ってみる", next: 4 },
      { label: "気にせず進む", next: 5 },
    ],
  },
  // 2 南
  {
    text: "海が見えてきた。波は穏やかで、潮の香りがする。",
    choices: [
      { label: "浜辺を歩く", next: 6 },
      { label: "舟に乗る", next: 7 },
    ],
  },
  // 3 町
  {
    text: "町はにぎわっている。\n行商人の声、子どもの笑い声。どこへ寄る？",
    choices: [
      { label: "宿に泊まる", next: 8 },
      { label: "市場を歩く", next: 9 },
    ],
  },
  // 4 足跡
  {
    text: "足跡の先に、傷ついた子オオカミがいた。\nこちらを見て、うなっている。",
    choices: [
      { label: "近づいて手当てする", next: 10 },
      { label: "その場を離れる", next: 11 },
    ],
  },
  // 5 気にせず
  {
    text: "山頂に着いた。\n眼下に、世界が広がっている。",
    choices: [
      { label: "思いきり叫んでみる", next: 12 },
      { label: "静かに見つめる", next: 13 },
    ],
  },
  // 6 浜辺
  {
    text: "浜辺を歩いていると、砂に埋もれた古い瓶を見つけた。\n中に、巻かれた紙が入っている。",
    choices: [
      { label: "紙を取り出して読む", next: 14 },
      { label: "瓶をそのまま海に返す", next: 15 },
    ],
  },
  // 7 舟
  {
    text: "舟で沖へ出た。\n遠くに、小さな島が見える。",
    choices: [
      { label: "島に向かう", next: 16 },
      { label: "浜に戻る", next: 17 },
    ],
  },
  // 8 宿
  {
    text: "宿で一夜を過ごした。\n朝、窓を開けると、町の空気がいつもと違う。\n今日は「祭り」らしい。",
    choices: [
      { label: "祭りに参加する", next: 18 },
      { label: "静かに町をあとにする", next: 19 },
    ],
  },
  // 9 市場
  {
    text: "市場で、フードを深くかぶった商人に声をかけられた。\n「運命の品を、安く譲ろう」",
    choices: [
      { label: "話を聞く", next: 20 },
      { label: "断って立ち去る", next: 21 },
    ],
  },
  // 10 オオカミを助ける
  {
    text: "子オオカミの傷を手当てした。\nしばらくすると、親らしきオオカミが現れた。\n子は駆け寄り、親はあなたを一瞬見て、森へ消えた。\n\n【エンド：森の恩返し】\nあなたは山を下りた。何度か、遠くで遠吠えが聞こえた。",
    choices: null,
  },
  // 11 オオカミから離れる
  {
    text: "その場を離れて、山道を下りた。\n後ろから、一匹の遠吠えが聞こえた。\n\n【エンド：無関心】\n町に着いたころには、もう忘れていた。",
    choices: null,
  },
  // 12 叫ぶ
  {
    text: "思いきり叫んだ。\nこだまが何度も返ってきた。\n誰かに聞こえたかもしれない。\n\n【エンド：こだま】\n山を下りる足取りは、少し軽かった。",
    choices: null,
  },
  // 13 静かに
  {
    text: "静かに見つめていた。\n風が吹き、雲が流れた。\n\n【エンド：頂上のひととき】\n言葉にしなくても、満たされた気がした。",
    choices: null,
  },
  // 14 手紙を読む
  {
    text: "紙には、崩れた字で「宝のありか」らしきことが書いてあった。\n場所は、この浜の北の岩場とある。",
    choices: [
      { label: "岩場へ向かう", next: 22 },
      { label: "信じずに忘れる", next: 23 },
    ],
  },
  // 15 瓶を返す
  {
    text: "瓶を海に返した。\n沈んでいく瓶が、一瞬、光った。\n\n【エンド：瓶の行方】\nあなたは、何かを手放した気がした。",
    choices: null,
  },
  // 16 島へ
  {
    text: "島に着いた。\n誰もいない。\nただ、古い祠と、一輪の花があった。\n\n【エンド：無人島】\nあなたは、しばらくそこに座っていた。",
    choices: null,
  },
  // 17 浜に戻る
  {
    text: "浜に戻った。\n日が傾き、空がオレンジに染まっている。\n\n【エンド：帰路】\n今日の海は、穏やかだった。",
    choices: null,
  },
  // 18 祭り
  {
    text: "祭りに混ざった。\n踊り、歌い、知らない人と杯を交わした。\n\n【エンド：祭りの夜】\n朝まで、眠らなかった。",
    choices: null,
  },
  // 19 町を出る
  {
    text: "祭りの準備が始まる音を背に、町を出た。\n静かな道の方が、今の自分には合っていた。\n\n【エンド：静かな朝】\n次の町まで、あと少し。",
    choices: null,
  },
  // 20 運命の品を聞く
  {
    text: "商人は、小さな「石」を取り出した。\n「これを胸に持て。道が開ける」",
    choices: [
      { label: "受け取る", next: 24 },
      { label: "「結構です」と断る", next: 25 },
    ],
  },
  // 21 市場で断る
  {
    text: "断って、その場を離れた。\n商人は何も言わず、次の客に話しかけている。\n\n【エンド：流れのまま】\nあなたは、今日も町を通り過ぎた。",
    choices: null,
  },
  // 22 岩場で宝探し
  {
    text: "岩場で探した。\n見つかったのは、錆びた箱。\n中には、昔の硬貨と、一枚の手紙。\n「届かなくてすまない」\n\n【エンド：届かなかった手紙】\nあなたは、誰かの代わりに、それを読んだ。",
    choices: null,
  },
  // 23 手紙を忘れる
  {
    text: "宝の話は忘れた。\n浜辺で、ただ波の音を聞いていた。\n\n【エンド：穏やかな午後】\nそれだけで、十分だった。",
    choices: null,
  },
  // 24 石を受け取る
  {
    text: "石を受け取った。\n胸にしまうと、少し体が軽くなった気がした。\n商人は「良い旅を」と言って、去った。\n\n【エンド：運命の石】\nその石を、あなたは今も持っている。",
    choices: null,
  },
  // 25 石を断る
  {
    text: "「結構です」と断った。\n商人は少し残念そうに、石をしまった。\n「また会おう」\n\n【エンド：また会う日まで】\n市場の雑踏に、消えていった。",
    choices: null,
  },
];

export default function Choice() {
  const [index, setIndex] = useState(0);
  const node = STORY[index];
  const isEnd = node.choices === null;

  const choose = (next) => {
    setIndex(next);
  };

  const restart = () => setIndex(0);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "linear-gradient(180deg, #1c1917 0%, #0c0a09 100%)",
        color: "#e7e5e4",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: 360,
          lineHeight: 1.75,
          fontSize: 17,
          whiteSpace: "pre-line",
          marginBottom: 28,
        }}
      >
        {node.text}
      </div>
      {!isEnd && (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
          {node.choices.map((c) => (
            <button
              key={c.label}
              onClick={() => choose(c.next)}
              style={{
                padding: "14px 28px",
                fontSize: 16,
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(255,255,255,0.08)",
                color: "#fff",
                cursor: "pointer",
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      {isEnd && (
        <button
          onClick={restart}
          style={{
            marginTop: 8,
            padding: "12px 24px",
            fontSize: 14,
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.2)",
            background: "rgba(255,255,255,0.06)",
            color: "#a8a29e",
            cursor: "pointer",
          }}
        >
          最初から
        </button>
      )}
    </div>
  );
}
