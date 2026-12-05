// Контракт HTTP API между игрой, кабинетом репетитора и сервером. Все пути начинаются с /api.
import type { Profile, WordStats } from "./profile.ts";

/** Что репетитор задаёт ученику. Пустые поля — ученик решает сам (как в офлайн-игре). */
export interface TutorSettings {
  /** Режим слов: auto | a | ab | b | custom. */
  words?: string;
  /** Свои слова в формате м(о)локо, по одному в строке. */
  customWords?: string;
  /** Лимиты на день: min, fresh, correct, battles, mistakes (0 — без лимита). */
  lim?: Record<string, number>;
  /**
   * Как ученик отвечает в бою. Пусто или нет поля — как выберет сам (переключатель «Выбор буквы | Пишу сам»
   * на главной). pick — только выбор буквы из двух; type — только вписывает слово целиком (награда ×2);
   * grow — «по росту»: новое слово выбором, после 2 верных подряд вписывает целиком, после ошибки при
   * вписывании слово один раз снова выбором (typeFor в content/rules.ts).
   */
  answer?: AnswerMode;
  /**
   * Темы в боях кампании и башни: dict — словарные слова, vowel — безударные гласные, pair — парные
   * согласные, tsya — -тся/-ться (topics/index.ts). Пусто или нет поля — только словарные, как раньше.
   * Тренировка по каждой теме у ребёнка открыта всегда.
   */
  topics?: string[];
  /**
   * Арена: босс недели и дуэли с призраками героев одноклассников. Только участники (true) видят друг друга —
   * имя, уровень, героя и меткость — и бьют общего босса недели. Нет поля — не участвует (ученики могут не знать
   * друг друга). PATCH без этого поля его не меняет: старый кабинет не выключит Арену случайно.
   */
  social?: boolean;
}
/** Режим ответа, который задаёт репетитор; "" — решает ученик. */
export type AnswerMode = "" | "pick" | "type" | "grow";

/**
 * Задание от репетитора: слова-монстры в логове и Хранитель. Открывается на устройстве ученика
 * в день from (без from — сразу), после until тихо пропадает. Без слов — просто подарок.
 */
export interface Task {
  id: string;
  title: string;
  /** Слова в формате м(о)локо. */
  words: string[];
  /** YYYY-MM-DD: с какого дня открыто. */
  from?: string;
  /** YYYY-MM-DD: последний день. */
  until?: string;
  /** Награда монетами, 0..1000. */
  coins: number;
  /** Большой сундук в награду. */
  chest?: boolean;
  /** Именная медаль с названием задания. */
  medal?: boolean;
  /** Напутствие на записке. */
  note?: string;
  /** Поздравление на экране победы; {имя} подставляется. */
  congrats?: string;
  createdAt: string;
}
/** Задание без id и даты создания — так его присылает кабинет. */
export type TaskInput = Omit<Task, "id" | "createdAt">;

/**
 * «Код домашки»: репетитор пишет в конце домашки код из 4 цифр, и бои в игре открываются, только когда
 * ученик его введёт. Так ученик глазами репетитора; ученику сам код не отдаётся (см. MeHomework).
 */
/**
 * На сколько один код открывает бои: суток с ввода, боёв или минут боя. Нет (null) — до нового кода.
 * Потратил — ворота снова заперты, пока репетитор не выдаст новый код. Сколько потрачено, считает игра
 * (Profile.hwUse): так работает и без сети, а сервер видит счётчик в присланном прогрессе.
 */
export interface HomeworkSpan {
  by: "days" | "battles" | "minutes";
  n: number;
}
export interface Homework {
  /** Режим включён: без введённого кода бои закрыты. */
  on: boolean;
  /** На сколько открывает бои один код; нет — до нового кода. */
  span?: HomeworkSpan | null;
  /** Текущий код, 4 цифры; null — ещё не создавался. */
  code: string | null;
  /** Когда создан текущий код. */
  createdAt: string | null;
  /** Когда ученик ввёл текущий код; null — ещё не вводил. */
  enteredAt: string | null;
}
/** Что знает о коде домашки ученик: закрыты ли бои. Сам код (и его хэш) ученику не приходит. */
export interface MeHomework {
  /** Режим включён, код есть, а ученик его ещё не ввёл. */
  locked: boolean;
  /** Когда создан код, который надо ввести (для текста «код в домашке от …»). */
  since: string | null;
  /** На сколько открывает бои код; нет — до нового кода (и у сервера до этой настройки). */
  span?: HomeworkSpan | null;
  /** Когда введён текущий код: с него игра считает потраченное (Profile.hwUse.at). Закрыто и введён — код потрачен. */
  enteredAt?: string | null;
}

/** Ученик глазами репетитора. */
export interface Student {
  id: string;
  name: string;
  /** Код входа для ученика. */
  code: string;
  settings: TutorSettings;
  tasks: Task[];
  /** Код домашки; null — режим ни разу не включали. */
  homework: Homework | null;
  profile: Profile | null;
  stats: WordStats | null;
  /** Номер версии прогресса, растёт при каждом сохранении. */
  rev: number;
  createdAt: string;
  updatedAt: string;
  /** Когда ученик последний раз присылал прогресс. */
  lastSeenAt: string | null;
}

// POST /api/tutor/login
export interface LoginRequest {
  password: string;
}
export interface TokenResponse {
  token: string;
}

// GET /api/tutor/me — кто вошёл в кабинет
export interface TutorMeResponse {
  /** admin — пароль администратора (владелец, отладка), tutor — собственный пароль учителя. */
  who: "admin" | "tutor";
  /** Когда учитель задал свой пароль; null — ещё не задавал, вход только паролем администратора. */
  tutorPasswordAt: string | null;
}
// POST /api/tutor/password — задать или сменить пароль учителя (хранится хэш в базе).
// Пароль администратора так не меняется: он в настройках сервера (npm run cloud:password).
export interface ChangePasswordRequest {
  /** Текущий пароль: учителя или администратора. */
  current: string;
  next: string;
}

// GET /api/tutor/students → Student[]
// POST /api/tutor/students
export interface CreateStudentRequest {
  name: string;
}
// PATCH /api/tutor/students/:id
export interface UpdateStudentRequest {
  name?: string;
  settings?: TutorSettings;
}
// POST /api/tutor/students/:id/tasks (TaskInput) → Task — новое задание
// PUT /api/tutor/students/:id/tasks/:taskId (TaskInput) → Task — исправить задание
// DELETE /api/tutor/students/:id/tasks/:taskId
// PUT /api/tutor/students/:id/homework (HomeworkModeRequest) → Student — включить или выключить «Код домашки».
// При включении, если кода ещё не было, он создаётся сразу.
export interface HomeworkModeRequest {
  on: boolean;
  /** На сколько открывает бои один код; null — до нового кода; нет поля — не менять. */
  span?: HomeworkSpan | null;
}
// POST /api/tutor/students/:id/homework/code → Student — новый код домашки; прежний больше не подходит,
// и бои снова закрыты, пока ученик не введёт новый.
// POST /api/tutor/students/:id/code — новый код, старый и все входы по нему перестают работать
// DELETE /api/tutor/students/:id

// POST /api/join
export interface JoinRequest {
  code: string;
}
export interface JoinResponse {
  token: string;
  name: string;
}

// GET /api/me
export interface MeResponse {
  name: string;
  settings: TutorSettings;
  tasks: Task[];
  /** Нет поля — у сервера до «Кода домашки»: бои открыты. */
  homework?: MeHomework;
  profile: Profile | null;
  stats: WordStats | null;
  rev: number;
  /** Босс недели (MeRaid) — только участнику Арены (TutorSettings.social). Нет поля — не участвует. */
  raid?: MeRaid;
}

// POST /api/me/homework — ученик вводит код из домашки. 200 — верно (или вводить ничего не надо);
// 403 — не тот код (HomeworkError.left — сколько попыток осталось в этот час); 429 — попытки кончились
// (HomeworkError.retryAt — когда можно снова).
export interface HomeworkRequest {
  code: string;
}
export type HomeworkResponse = MeHomework;
export interface HomeworkError {
  error: string;
  left?: number;
  retryAt?: string;
}

// PUT /api/me/progress
export interface ProgressRequest {
  profile: Profile;
  stats: WordStats;
  /** rev, на котором основаны изменения. Если на сервере уже другой — 409 и актуальные данные. */
  baseRev: number;
}
export interface ProgressResponse {
  rev: number;
}
/** Тело ответа 409. */
export type ProgressConflict = MeResponse;

export interface ApiError {
  error: string;
}

// ---------- Арена: босс недели и дуэли с призраками (TutorSettings.social) ----------

/** Неделя — ISO-неделя по Москве (UTC+3), ключ «2026-W49». */
export type WeekKey = string;

/** Строка таблицы босса недели: имя (как задал учитель) и верных ответов за неделю. */
export interface RaidTop {
  name: string;
  hits: number;
  /** Это сам ученик, который спрашивает. */
  me?: boolean;
}
/** Итог прошлой недели: победили ли общими силами и сколько ударов было у этого ученика. */
export interface RaidLastWeek {
  wk: WeekKey;
  won: boolean;
  mine: number;
}
/**
 * Босс недели в ответе /me. Жизни — RAID_PER_KID × участников, игравших за 14 дней до начала недели (или уже
 * ударивших на этой), не меньше RAID_MIN. Удар — верный ответ в любом бою (Profile.raid).
 */
export interface MeRaid {
  wk: WeekKey;
  /** Номер недели по счёту: какой босс — решает игра (raidBoss в content/raid.js), у всех один и тот же. */
  boss: number;
  hp: number;
  /** Ударов всего (у всех участников, как знает сервер). */
  hits: number;
  /** Ударов этого ученика, как знает сервер: игра прибавляет свои новые к hits − mine. */
  mine: number;
  /** Участники с ударами на этой неделе, по убыванию (не больше 10). */
  top: RaidTop[];
  /** Прошлая неделя; нет поля — тогда никто не бил. */
  lastWeek?: RaidLastWeek;
}

/**
 * Одноклассник для дуэли (GET /api/me/arena): только имя, уровень, герой и меткость. id — не id ученика,
 * а его отпечаток (стабильный, по нему игра помнит победы над призраком).
 */
export interface ArenaKid {
  id: string;
  name: string;
  lvl: number;
  equip: Profile["equip"];
  look?: Profile["look"];
  /** Верных ответов с надетым питомцем (ступень роста — petStage в игре). */
  pet?: number;
  /** Верных ответов с Клинком Владыки Слова (Profile.wordblade): по ним игра рисует его ступень. */
  blade?: number;
  /** Верных ответов с надетым оружием (Profile.wpXp): по ним игра рисует звёзды пробуждения. */
  wp?: number;
  /** Меткость за 14 дней (по Profile.dlog, иначе по статистике слов), 0..1. */
  acc: number;
}
// GET /api/me/arena → ArenaResponse; не участник Арены — 403.
export interface ArenaResponse {
  kids: ArenaKid[];
}
