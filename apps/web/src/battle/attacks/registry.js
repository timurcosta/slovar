// Реестр ответных атак боссов из модулей миров (battle/attacks/*.js). Вид атаки — ATTACK[палитра].k (или atk формы);
// если вид есть здесь, bossAttack (effects.js) зовёт его вместо своих. Атака сама рисует попадание.
// fn({ mouth, to, c, n, atk, outcome, feet }) → мс до попадания (тогда снимается сердце).
//   mouth — откуда бьёт босс, to — куда (тело героя; при щите и уклоне — другая точка), c — цвета
//   [светлый, средний, тёмный], n — сколько раз, atk — вся запись атаки (big и т. п.), feet — ноги героя.
export const ATTACKS = {};
export function registerAttack(kind, fn) {
  ATTACKS[kind] = fn;
}
