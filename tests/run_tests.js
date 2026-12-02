// 益智闯关 Node 测试：判题、流程、计分、提示、计时、页面结构、禁词。
// 跑法：node tests/run_tests.js（在 puzzle_level_agent 目录下）
"use strict";
const fs = require("fs");
const path = require("path");
const child_process = require("child_process");

const DIR = path.join(__dirname, "..");
let pass = 0, fail = 0;
function ok(cond, label){
  if(cond){ pass++; console.log("PASS: " + label); }
  else { fail++; console.log("FAIL: " + label); }
}
function eq(a, b, label){ ok(a === b, label + "（得到 " + JSON.stringify(a) + "，期望 " + JSON.stringify(b) + "）"); }

// ---------- 1. 读出 index.html 里的脚本，语法检查 + 载入 ----------
const html = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
const m = html.match(/<script>([\s\S]*?)<\/script>/);
ok(!!m, "index.html 里有一段内联脚本");
const script = m ? m[1] : "";
const tmpJs = "/tmp/puzzle_level_script_check.js";
fs.writeFileSync(tmpJs, script);
try {
  child_process.execSync("node --check " + tmpJs, {stdio: "pipe"});
  ok(true, "脚本通过 node --check，无语法错误");
} catch(e){
  ok(false, "脚本通过 node --check，无语法错误（" + e.message + "）");
}
let api = null;
try {
  eval(script + "\n;module.exports = {LEVELS, checkAnswer, scoreForLevel, formatTime, newGame, submitAnswer, useHint, normalizeInput};");
  api = module.exports;
  ok(true, "脚本在 Node 里载入成功（DOM 部分自动跳过）");
} catch(e){
  ok(false, "脚本在 Node 里载入成功（" + e.message + "）");
}
if(!api){ console.log("\n" + pass + " 通过，" + fail + " 失败"); process.exit(1); }
const LEVELS = api.LEVELS;

// ---------- 2. 题目数据完整 ----------
eq(LEVELS.length, 10, "一共 10 关");
const TYPES = ["数字推理", "数学速算", "字谜", "逻辑推理", "图形规律", "记忆"];
LEVELS.forEach(function(lv, i){
  eq(lv.n, i + 1, "第 " + (i + 1) + " 关编号正确");
  ok(TYPES.indexOf(lv.type) >= 0, "第 " + lv.n + " 关类型在允许清单里：" + lv.type);
  ok(lv.q && lv.q.length > 0, "第 " + lv.n + " 关有题目");
  ok(lv.answer && String(lv.answer).length > 0, "第 " + lv.n + " 关有答案");
  ok(lv.hint && lv.hint.length > 0, "第 " + lv.n + " 关有提示");
  ok(lv.teach && lv.teach.length > 0, "第 " + lv.n + " 关有答错讲解");
  ok(lv.why && lv.why.length > 0, "第 " + lv.n + " 关有解题思路");
});
const typeCount = {};
LEVELS.forEach(function(lv){ typeCount[lv.type] = (typeCount[lv.type] || 0) + 1; });
ok(typeCount["数字推理"] === 2 && typeCount["数学速算"] === 2 && typeCount["字谜"] === 2 &&
   typeCount["逻辑推理"] === 2 && typeCount["图形规律"] === 1 && typeCount["记忆"] === 1,
   "题型混合：数字推理2、速算2、字谜2、逻辑2、图形1、记忆1");

// ---------- 3. 答案独立重算（不信任题目数据本身） ----------
eq(8 + 2, Number(LEVELS[0].answer), "第 1 关：2、4、6、8 下一个是 10");
eq(15 + 23 - 9, Number(LEVELS[1].answer), "第 2 关：15+23-9 = 29");
eq(3 + 1 + 5, Number(LEVELS[3].answer), "第 4 关：排队 3+1+5 = 9");
eq(5 + 8, Number(LEVELS[4].answer), "第 5 关：斐波那契 5+8 = 13");
const died = 17 - 9;
eq(died, 8, "第 8 关：死了 8 只");
eq(17 - died, Number(LEVELS[7].answer), "第 8 关：还剩 9 只");
let sum = 0; for(let i = 1; i <= 20; i++) sum += i;
eq(sum, Number(LEVELS[8].answer), "第 9 关：1 加到 20 = 210");
eq(LEVELS[2].answer, "水", "第 3 关：越洗越脏是水");
eq(LEVELS[6].answer, "错", "第 7 关：人人读错的字是错");
// 图形关：第 9 个是 ○，第 10 个回到 □
const seq = ["△", "○", "□"];
const shown = LEVELS[5].q.match(/[△○□]/g);
eq(shown.length, 8, "第 6 关：题目给了 8 个图形");
eq(seq[shown.length % 3], LEVELS[5].answer, "第 6 关：下一个图形是 □");
eq(LEVELS[5].options.length, 3, "第 6 关有 3 个选项");
ok(LEVELS[5].options.indexOf(LEVELS[5].answer) >= 0, "第 6 关答案在选项里");
// 记忆关：5 位不重复数字
const mem = LEVELS[9].memory;
ok(/^\d{5}$/.test(mem), "第 10 关记忆数字是 5 位");
ok(new Set(mem.split("")).size === 5, "第 10 关记忆数字 5 位各不相同");
eq(mem, LEVELS[9].answer, "第 10 关答案就是要记的数字");

// ---------- 4. 判题 ----------
const CORRECT = ["10", "29", "水", "9", "13", "□", "错", "9", "210", "73915"];
const WRONG = ["9", "30", "火", "8", "12", "○", "对", "8", "211", "73951"];
LEVELS.forEach(function(lv, i){
  ok(api.checkAnswer(lv, CORRECT[i]), "第 " + lv.n + " 关：正确答案通过");
  ok(!api.checkAnswer(lv, WRONG[i]), "第 " + lv.n + " 关：错误答案不通过");
  ok(!api.checkAnswer(lv, ""), "第 " + lv.n + " 关：空输入不通过");
  ok(!api.checkAnswer(lv, "   "), "第 " + lv.n + " 关：只有空白不通过");
});
ok(api.checkAnswer(LEVELS[0], " 10 "), "第 1 关：带空格的 10 也通过");
ok(api.checkAnswer(LEVELS[0], "１０"), "第 1 关：全角 １０ 也通过");
ok(api.checkAnswer(LEVELS[0], "10.0"), "第 1 关：10.0 也通过");

// ---------- 5. 流程：进关、留关、通关 ----------
let g = api.newGame();
eq(g.levelIndex, 0, "新开一局从第 1 关开始");
eq(g.hints, 3, "新开一局有 3 次提示");
eq(g.score, 0, "新开一局分数 0");
let r = api.submitAnswer(g, LEVELS[0], "9");
ok(r.ok && !r.correct, "答错返回 correct=false");
eq(g.levelIndex, 0, "答错留在本关");
eq(g.levelWrong, 1, "答错一次记 1 次");
r = api.submitAnswer(g, LEVELS[0], "10");
ok(r.correct && r.gained === 90, "答错一次再答对，本关得 90 分");
eq(g.levelIndex, 1, "答对进下一关");
eq(g.score, 90, "总分 90");
// 全对通关
g = api.newGame();
for(let i = 0; i < 10; i++){
  r = api.submitAnswer(g, LEVELS[i], CORRECT[i]);
  ok(r.correct, "全对流程：第 " + (i + 1) + " 关通过");
}
ok(g.finished, "10 关全对即通关");
eq(g.score, 1000, "全对满分 1000");
r = api.submitAnswer(g, LEVELS[9], "73915");
ok(!r.ok, "通关后再提交不接受");

// ---------- 6. 计分 ----------
eq(api.scoreForLevel(0, 0), 100, "首答对 100 分");
eq(api.scoreForLevel(1, 0), 90, "答错 1 次 90 分");
eq(api.scoreForLevel(0, 1), 80, "用 1 次提示 80 分");
eq(api.scoreForLevel(2, 1), 60, "答错 2 次 + 提示 1 次 60 分");
eq(api.scoreForLevel(10, 0), 10, "答错很多次保底 10 分");
eq(api.scoreForLevel(0, 5), 10, "提示很多次保底 10 分");
g = api.newGame();
api.submitAnswer(g, LEVELS[0], "9");
api.submitAnswer(g, LEVELS[0], "8");
api.useHint(g);
r = api.submitAnswer(g, LEVELS[0], "10");
eq(r.gained, 60, "实战：答错 2 次 + 提示 1 次再答对得 60 分");

// ---------- 7. 提示 ----------
g = api.newGame();
eq(api.useHint(g), LEVELS[0].hint, "第 1 次提示返回第 1 关的提示");
eq(g.hints, 2, "用 1 次提示剩 2 次");
eq(g.hintsUsed, 1, "提示用过 1 次");
api.useHint(g); api.useHint(g);
eq(g.hints, 0, "用 3 次提示剩 0 次");
eq(api.useHint(g), null, "提示用完再点返回 null");
eq(g.hints, 0, "提示不会变成负数");

// ---------- 8. 计时格式 ----------
eq(api.formatTime(0), "00:00", "计时 0 秒");
eq(api.formatTime(65), "01:05", "计时 65 秒");
eq(api.formatTime(600), "10:00", "计时 600 秒");
eq(api.formatTime(3599), "59:59", "计时 3599 秒");

// ---------- 9. 页面结构 ----------
const IDS = ["levelLabel","scoreLabel","timeLabel","hintLabel","barFill","typeLabel","question",
  "memoryBox","memorySeq","memoryCount","answerInput","submitBtn","choiceRow","inputRow",
  "hintBtn","reviewBtn","restartBtn","feedback","hintBox","gameBox","winBox","winStats","againBtn"];
IDS.forEach(function(id){
  ok(html.indexOf('id="' + id + '"') >= 0, "页面里有元素 #" + id);
});
ok(html.indexOf("<script src") < 0 && html.indexOf("http://") < 0 && html.indexOf("https://") < 0,
   "单文件零依赖：没有外部脚本和外部链接");
ok(html.indexOf("<link") < 0, "没有外部样式表");
ok(html.indexOf("zh-CN") >= 0, "页面语言是 zh-CN");

// ---------- 10. 不提钱：禁词扫描 ----------
const FORBIDDEN = ["收费", "价格", "购买", "付费", "赚钱", "免费", "花钱", "人民币", "支付宝", "充值", "订阅", "打赏", "¥", "$", "元"];
const FILES = ["SKILL.md", "skill.yaml", "README.md", "index.html", "references/puzzles.md"];
FILES.forEach(function(f){
  const content = fs.readFileSync(path.join(DIR, f), "utf8");
  FORBIDDEN.forEach(function(w){
    ok(content.indexOf(w) < 0, f + " 里没有出现「" + w + "」");
  });
});

// ---------- 11. 题库文件与页面一致 ----------
const bank = fs.readFileSync(path.join(DIR, "references/puzzles.md"), "utf8");
LEVELS.forEach(function(lv){
  ok(bank.indexOf(lv.answer) >= 0, "题库里有第 " + lv.n + " 关的答案");
  ok(bank.indexOf(lv.why) >= 0, "题库里有第 " + lv.n + " 关的解题思路");
});
const yaml = fs.readFileSync(path.join(DIR, "skill.yaml"), "utf8");
ok(yaml.indexOf("name: puzzle_level_agent") >= 0, "skill.yaml 名字是 puzzle_level_agent");
ok(yaml.indexOf("title:") >= 0 && yaml.indexOf("description:") >= 0 && yaml.indexOf("version:") >= 0,
   "skill.yaml 有名字、标题、描述、版本");

// ---------- 汇总 ----------
console.log("\n" + pass + " 通过，" + fail + " 失败");
process.exit(fail === 0 ? 0 : 1);
