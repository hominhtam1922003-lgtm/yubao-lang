/**
 * Đồ Thị Tiên Quyết (Prerequisite DAG) & Tập Đã Dạy (`taught_set`) — YL-001 & YL-002.
 *
 * Nguyên tắc:
 * - `content/prereq-map.json` được sinh TỰ ĐỘNG từ curriculum + lessons + words (cấm sửa tay).
 * - `getTaughtSet(...)` trả về hợp `newWordIds` của các bài đã hoàn thành + bài hiện tại.
 * - Bộ sinh bài chỉ bốc đáp án nhiễu từ `taught_set` (`allowedPool`) -> leakage = 0.
 */

import type { LangCode, LangCourseBundle, LangVocabItem } from '../data/lang/langTypes';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import type { CurriculumTrack } from './db';
import { buildTopicMicroLessons } from './duoSessionGenerator';
import { buildLangMicroLessons } from './langCourseEngine';

export interface PrereqNode {
  id: string;
  lang: 'zh' | 'en' | 'ja';
  track?: CurriculumTrack;
  stage: number;
  topicId: number;
  lessonIndex: number;
  groupKey: 'core' | 'dialogue' | 'expand';
  prereqNodes: string[];
  newWordIds: string[];
}

export interface PrereqMapFile {
  version: number;
  generatedBy: string;
  checksum: string;
  tracks: {
    zh: Record<CurriculumTrack, PrereqNode[]>;
    en: PrereqNode[];
    ja: PrereqNode[];
  };
}

export interface ZhStageDataBundle {
  words: WordItem[];
  lessons: LessonItem[];
}

/**
 * Xây dựng DAG tiên quyết cho một tầng Tiếng Trung (`co-ban` | `nang-cao` | `bct`)
 * trực tiếp từ `curriculum` + dữ liệu 4 chặng (`words.json`, `lessons.json`).
 */
export function buildZhTrackPrereqNodes(
  track: CurriculumTrack,
  curriculum: CurriculumMeta,
  stages: Record<number, ZhStageDataBundle>,
): PrereqNode[] {
  const nodes: PrereqNode[] = [];
  let prevNodeId: string | null = null;

  for (const st of curriculum.stages) {
    const bundle = stages[st.id];
    if (!bundle) continue;
    for (const topic of st.topics) {
      const micro = buildTopicMicroLessons(topic.id, st.topics, bundle.words, bundle.lessons);
      for (const ml of micro) {
        const id = `${track}:t${topic.id}:l${ml.lessonIndex}`;
        nodes.push({
          id,
          lang: 'zh',
          track,
          stage: st.id,
          topicId: topic.id,
          lessonIndex: ml.lessonIndex,
          groupKey: ml.groupKey,
          prereqNodes: prevNodeId ? [prevNodeId] : [],
          newWordIds: ml.words.map((w) => w.id),
        });
        prevNodeId = id;
      }
    }
  }
  return nodes;
}

/**
 * Xây dựng DAG tiên quyết cho Tiếng Anh (`en`) hoặc Tiếng Nhật (`ja`)
 * trực tiếp từ `LangCourseBundle` + `content/{lang}/stage-{1..4}/words.json`.
 */
export function buildLangPrereqNodes(
  lang: LangCode,
  course: LangCourseBundle,
  stageExtra: Record<number, LangVocabItem[]>,
): PrereqNode[] {
  const nodes: PrereqNode[] = [];
  let prevNodeId: string | null = null;

  for (const unit of course.units) {
    const extra = stageExtra[unit.stage] ?? [];
    const micro = buildLangMicroLessons(unit, extra, lang);
    for (const ml of micro) {
      const id = `${lang}:u${unit.id}:s${ml.stepIndex}`;
      nodes.push({
        id,
        lang,
        stage: unit.stage,
        topicId: unit.id,
        lessonIndex: ml.stepIndex,
        groupKey: ml.groupKey,
        prereqNodes: prevNodeId ? [prevNodeId] : [],
        newWordIds: ml.words.map((w) => w.id),
      });
      prevNodeId = id;
    }
  }
  return nodes;
}

/** Băm FNV-1a 64-bit (2x32-bit hex) xác định hoàn toàn, chạy được cả Node và Browser. */
export function computePrereqChecksum(tracks: PrereqMapFile['tracks']): string {
  const canonical = JSON.stringify(tracks);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/** Kiểm tra tính hợp lệ DAG: không chu trình, mọi prereqNode tồn tại và đứng trước. */
export function validatePrereqDag(nodes: readonly PrereqNode[]): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const node of nodes) {
    if (seen.has(node.id)) {
      errors.push(`Trùng node id: ${node.id}`);
    }
    for (const pre of node.prereqNodes) {
      if (!seen.has(pre)) {
        errors.push(`Node ${node.id} tham chiếu tiên quyết chưa xuất hiện / tạo chu trình: ${pre}`);
      }
    }
    seen.add(node.id);
  }
  return { ok: errors.length === 0, errors };
}

/**
 * `getTaughtSet` (ZH): hợp `newWordIds` của các bài đã hoàn thành + bài hiện tại.
 * Nếu `includePrerequisiteAncestors = true` (dùng khi mô phỏng học tuần tự đến node hiện tại),
 * toàn bộ tổ tiên trong DAG của bài hiện tại cũng được xem là đã dạy.
 */
export function getTaughtSet(params: {
  prereqNodes?: readonly PrereqNode[];
  track?: CurriculumTrack;
  completedNodeKeys?: readonly string[];
  completedUnitIds?: readonly number[];
  currentTopicId?: number;
  currentLessonIndex?: number;
  currentLessonWords?: readonly WordItem[];
  recapWords?: readonly WordItem[];
  includePrerequisiteAncestors?: boolean;
}): Set<string> {
  const taught = new Set<string>();
  const completedKeys = new Set(params.completedNodeKeys ?? []);
  const completedUnits = new Set(params.completedUnitIds ?? []);
  const nodes = params.prereqNodes ?? [];
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const addNodeAndAncestors = (startId: string) => {
    const stack = [startId];
    const visited = new Set<string>();
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      const node = nodeById.get(id);
      if (!node) continue;
      for (const wid of node.newWordIds) taught.add(wid);
      for (const pre of node.prereqNodes) {
        if (!visited.has(pre)) stack.push(pre);
      }
    }
  };

  for (const node of nodes) {
    if (completedKeys.has(node.id) || completedUnits.has(node.topicId)) {
      for (const wid of node.newWordIds) taught.add(wid);
    }
  }

  if (typeof params.currentTopicId === 'number') {
    const currentIdx = Math.max(1, params.currentLessonIndex ?? 1);
    const track = params.track ?? nodes[0]?.track ?? 'co-ban';
    const currentId = `${track}:t${params.currentTopicId}:l${currentIdx}`;

    if (params.includePrerequisiteAncestors) {
      addNodeAndAncestors(currentId);
    } else {
      // Các bài nhỏ trước đó trong cùng chủ đề (1..lessonIndex) và chính node hiện tại
      for (const node of nodes) {
        if (node.topicId === params.currentTopicId && node.lessonIndex <= currentIdx) {
          if (node.lessonIndex === currentIdx || completedKeys.has(node.id)) {
            for (const wid of node.newWordIds) taught.add(wid);
          }
        }
      }
    }
  }

  for (const w of params.currentLessonWords ?? []) taught.add(w.id);
  for (const w of params.recapWords ?? []) taught.add(w.id);

  return taught;
}

/** Lọc danh sách `WordItem` giữ đúng những từ nằm trong `taughtIds` (khử trùng theo id). */
export function resolveTaughtWordPool(
  candidateWords: readonly WordItem[],
  taughtIds: ReadonlySet<string>,
  priorityWords: readonly WordItem[] = [],
): WordItem[] {
  const out: WordItem[] = [];
  const seen = new Set<string>();
  for (const w of priorityWords) {
    if (seen.has(w.id)) continue;
    seen.add(w.id);
    out.push(w);
  }
  for (const w of candidateWords) {
    if (!taughtIds.has(w.id) || seen.has(w.id)) continue;
    seen.add(w.id);
    out.push(w);
  }
  return out;
}

/**
 * `getLangTaughtSet` (EN / JA): hợp `newWordIds` của các bước đã hoàn thành + bước hiện tại.
 */
export function getLangTaughtSet(params: {
  lang: LangCode;
  prereqNodes?: readonly PrereqNode[];
  completedSteps?: readonly string[]; // dạng 'u1:s1'
  completedLegendaryUnits?: readonly number[];
  currentUnitId?: number;
  currentStepIndex?: number;
  currentStepWords?: readonly LangVocabItem[];
  includePrerequisiteAncestors?: boolean;
}): Set<string> {
  const taught = new Set<string>();
  const completedStepSet = new Set(params.completedSteps ?? []);
  const legendarySet = new Set(params.completedLegendaryUnits ?? []);
  const nodes = params.prereqNodes ?? [];
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const addNodeAndAncestors = (startId: string) => {
    const stack = [startId];
    const visited = new Set<string>();
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      const node = nodeById.get(id);
      if (!node) continue;
      for (const wid of node.newWordIds) taught.add(wid);
      for (const pre of node.prereqNodes) {
        if (!visited.has(pre)) stack.push(pre);
      }
    }
  };

  for (const node of nodes) {
    const stepKey = `u${node.topicId}:s${node.lessonIndex}`;
    if (completedStepSet.has(stepKey) || legendarySet.has(node.topicId)) {
      for (const wid of node.newWordIds) taught.add(wid);
    }
  }

  if (typeof params.currentUnitId === 'number') {
    const stepIdx = Math.max(1, params.currentStepIndex ?? 1);
    const currentId = `${params.lang}:u${params.currentUnitId}:s${stepIdx}`;
    if (params.includePrerequisiteAncestors) {
      addNodeAndAncestors(currentId);
    } else {
      const curNode = nodeById.get(currentId);
      if (curNode) {
        for (const wid of curNode.newWordIds) taught.add(wid);
      }
    }
  }

  for (const w of params.currentStepWords ?? []) taught.add(w.id);
  return taught;
}

/** Lọc danh sách `LangVocabItem` giữ đúng những từ nằm trong `taughtIds` (khử trùng theo id). */
export function resolveLangTaughtWordPool(
  candidateWords: readonly LangVocabItem[],
  taughtIds: ReadonlySet<string>,
  priorityWords: readonly LangVocabItem[] = [],
): LangVocabItem[] {
  const out: LangVocabItem[] = [];
  const seen = new Set<string>();
  for (const w of priorityWords) {
    if (seen.has(w.id)) continue;
    seen.add(w.id);
    out.push(w);
  }
  for (const w of candidateWords) {
    if (!taughtIds.has(w.id) || seen.has(w.id)) continue;
    seen.add(w.id);
    out.push(w);
  }
  return out;
}
