import { useMemo, useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import type { ResolvedCorpusMeta } from '../core/types';
import { playHanziAudio } from '../core/audio';
import {
  assembleHangulSyllable,
  calculateThaiTone,
  getScriptAtlasForLang,
  HANGUL_FINALS,
  HANGUL_INITIALS,
  HANGUL_VOWELS,
  predictGermanGenderBySuffix,
  type ThaiConsonantClass,
  type ThaiSyllableType,
  type ThaiToneMark,
} from '../core/scriptEngines';

interface ScriptAtlasPanelProps {
  meta: ResolvedCorpusMeta;
  audioRate: number;
}

export function ScriptAtlasPanel({ meta, audioRate }: ScriptAtlasPanelProps) {
  const atlas = useMemo(() => getScriptAtlasForLang(meta.lang), [meta.lang]);

  // Thai Tone Calculator interactive state
  const [thClass, setThClass] = useState<ThaiConsonantClass>('low');
  const [thSyl, setThSyl] = useState<ThaiSyllableType>('live');
  const [thMark, setThMark] = useState<ThaiToneMark>('tho');
  const thaiResult = useMemo(
    () => calculateThaiTone({ consonantClass: thClass, syllableType: thSyl, toneMark: thMark }),
    [thClass, thSyl, thMark],
  );

  // Korean Hangul Block Assembler interactive state
  const [koL, setKoL] = useState<number>(18); // ㅎ
  const [koV, setKoV] = useState<number>(0);  // ㅏ
  const [koT, setKoT] = useState<number>(4);  // ㄴ -> 한
  const koResult = useMemo(() => assembleHangulSyllable(koL, koV, koT), [koL, koV, koT]);

  // German Gender Predictor interactive state
  const [deNoun, setDeNoun] = useState('Freundschaft');
  const deResult = useMemo(() => predictGermanGenderBySuffix(deNoun), [deNoun]);

  const speak = (text: string) => {
    playHanziAudio(text, '', '', audioRate, `atlas:${meta.lang}:${text}`, meta.bcp47);
  };

  return (
    <div className="bk-panel bk-atlas-panel" data-testid="panel-atlas">
      <div className="bk-page-head">
        <span className="bk-running-head">HỆ CHỮ, ÂM & QUY TẮC · {meta.bcp47.toUpperCase()}</span>
        <span className="bk-pill-muted">Tương tác trực tiếp</span>
      </div>

      <div className="bk-atlas-scroll">
        <div className="bk-atlas-intro">
          <h2 className="bk-atlas-title">{atlas.headlineVi}</h2>
          <p className="bk-atlas-lead">{atlas.leadVi}</p>
        </div>

        {/* INTERACTIVE THAI TONE CALCULATOR */}
        {atlas.interactiveWidget === 'thai-tone' && (
          <div className="bk-calc-card" data-testid="thai-tone-calculator">
            <div className="bk-section-kicker">
              <Sparkles size={12} /> MÁY TÍNH THANH ĐIỆU THÁI TỰ ĐỘNG
            </div>
            <div className="bk-calc-controls">
              <div className="bk-calc-row">
                <span className="bk-calc-label">1. Lớp phụ âm</span>
                <div className="bk-calc-pills">
                  {(
                    [
                      ['mid', 'Trung (ก จ ด ต บ ป อ)'],
                      ['high', 'Cao (ข ฉ ถ ผ ฝ ส ห)'],
                      ['low', 'Thấp (ค ม น พ ร ล ว...)'],
                    ] as [ThaiConsonantClass, string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      data-testid={`th-cls-${val}`}
                      className={`bk-paper-chip ${thClass === val ? 'is-active' : ''}`}
                      onClick={() => setThClass(val)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bk-calc-row">
                <span className="bk-calc-label">2. Dấu thanh</span>
                <div className="bk-calc-pills">
                  {(
                    [
                      ['none', 'Không dấu'],
                      ['ek', '่ Mai Ek'],
                      ['tho', '้ Mai Tho'],
                      ['tri', '๊ Mai Tri'],
                      ['jattawa', '๋ Jattawa'],
                    ] as [ThaiToneMark, string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      data-testid={`th-mark-${val}`}
                      className={`bk-paper-chip ${thMark === val ? 'is-active' : ''}`}
                      onClick={() => setThMark(val)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {thMark === 'none' && (
                <div className="bk-calc-row">
                  <span className="bk-calc-label">3. Loại âm tiết</span>
                  <div className="bk-calc-pills">
                    {(
                      [
                        ['live', 'Âm sống (dài / ม น ง ย ว)'],
                        ['dead-short', 'Âm chết · nguyên âm ngắn'],
                        ['dead-long', 'Âm chết · nguyên âm dài'],
                      ] as [ThaiSyllableType, string][]
                    ).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        data-testid={`th-syl-${val}`}
                        className={`bk-paper-chip ${thSyl === val ? 'is-active' : ''}`}
                        onClick={() => setThSyl(val)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bk-calc-output" data-testid="thai-tone-result">
              <div className="bk-calc-out-main">
                <svg className="bk-tone-svg" viewBox="0 0 24 18" width="28" height="20" aria-hidden="true">
                  <path d={thaiResult.pitchPath} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
                <div>
                  <strong>
                    {thaiResult.labelVi} · {thaiResult.thaiName}
                  </strong>
                  <p>{thaiResult.ruleVi}</p>
                  <small>Ví dụ: {thaiResult.example}</small>
                </div>
              </div>
              <button
                type="button"
                className="bk-mini-btn"
                onClick={() => speak(thaiResult.example.split(' ')[0])}
              >
                <Volume2 size={13} /> Nghe ví dụ
              </button>
            </div>
          </div>
        )}

        {/* INTERACTIVE KOREAN HANGUL BLOCK ASSEMBLER */}
        {atlas.interactiveWidget === 'hangul-builder' && (
          <div className="bk-calc-card" data-testid="hangul-block-builder">
            <div className="bk-section-kicker">
              <Sparkles size={12} /> XƯỞNG GHÉP KHỐI ÂM TIẾT HANGUL (UNICODE 0xAC00)
            </div>
            <div className="bk-hangul-stage">
              <button
                type="button"
                className="bk-hangul-preview"
                data-testid="hangul-assembled-syllable"
                lang="ko-KR"
                onClick={() => speak(koResult.syllable)}
                title="Bấm để nghe âm tiết vừa ghép"
              >
                <strong>{koResult.syllable}</strong>
                <span>{koResult.romanization}</span>
                <small>{koResult.formula}</small>
              </button>

              <div className="bk-hangul-pickers">
                <div className="bk-calc-row">
                  <span className="bk-calc-label">Phụ âm đầu (초성)</span>
                  <div className="bk-jamo-grid">
                    {HANGUL_INITIALS.map((item) => (
                      <button
                        key={item.ch}
                        type="button"
                        data-testid={`ko-init-${item.ch}`}
                        className={`bk-jamo-btn ${koL === item.idx ? 'is-active' : ''}`}
                        onClick={() => {
                          setKoL(item.idx);
                          speak(assembleHangulSyllable(item.idx, koV, koT).syllable);
                        }}
                      >
                        <strong lang="ko-KR">{item.ch}</strong>
                        <small>{item.rom || '∅'}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bk-calc-row">
                  <span className="bk-calc-label">Nguyên âm (중성)</span>
                  <div className="bk-jamo-grid">
                    {HANGUL_VOWELS.map((item) => (
                      <button
                        key={item.ch}
                        type="button"
                        data-testid={`ko-vow-${item.ch}`}
                        className={`bk-jamo-btn ${koV === item.idx ? 'is-active' : ''}`}
                        onClick={() => {
                          setKoV(item.idx);
                          speak(assembleHangulSyllable(koL, item.idx, koT).syllable);
                        }}
                      >
                        <strong lang="ko-KR">{item.ch}</strong>
                        <small>{item.rom}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bk-calc-row">
                  <span className="bk-calc-label">Âm đáy Batchim (받침)</span>
                  <div className="bk-jamo-grid">
                    {HANGUL_FINALS.map((item) => (
                      <button
                        key={item.ch}
                        type="button"
                        data-testid={`ko-fin-${item.ch}`}
                        className={`bk-jamo-btn ${koT === item.idx ? 'is-active' : ''}`}
                        onClick={() => {
                          setKoT(item.idx);
                          speak(assembleHangulSyllable(koL, koV, item.idx).syllable);
                        }}
                      >
                        <strong lang="ko-KR">{item.ch}</strong>
                        <small>{item.rom || 'mở'}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* INTERACTIVE GERMAN GENDER PREDICTOR */}
        {atlas.interactiveWidget === 'german-gender' && (
          <div className="bk-calc-card" data-testid="german-gender-predictor">
            <div className="bk-section-kicker">
              <Sparkles size={12} /> BỘ PHÂN TÍCH GIỐNG TỪ DER / DIE / DAS THEO HẬU TỐ
            </div>
            <div className="bk-calc-pills">
              {['Freundschaft', 'Prüfung', 'Mädchen', 'Lehrer', 'Gesundheit', 'Instrument'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className={`bk-paper-chip ${deNoun === sample ? 'is-active' : ''}`}
                  onClick={() => {
                    setDeNoun(sample);
                    const pred = predictGermanGenderBySuffix(sample);
                    speak(pred.article === 'unknown' ? sample : `${pred.article} ${sample}`);
                  }}
                >
                  {sample}
                </button>
              ))}
            </div>
            <input
              id="atlas-de-noun"
              name="deNoun"
              type="text"
              className="bk-atlas-input"
              value={deNoun}
              aria-label="Nhập danh từ tiếng Đức để đoán giống từ"
              placeholder="Nhập danh từ tiếng Đức (ví dụ: Wohnung, Freiheit, Mädchen)..."
              onChange={(e) => setDeNoun(e.target.value)}
            />
            <div className="bk-calc-output" data-testid="german-gender-result">
              <div className="bk-calc-out-main">
                <span
                  className={`bk-tone-pill ${
                    deResult.article === 'der'
                      ? 'is-de-m'
                      : deResult.article === 'die'
                        ? 'is-de-f'
                        : 'is-de-n'
                  }`}
                >
                  {deResult.article === 'unknown' ? 'Gốc riêng' : `${deResult.article} ${deNoun.replace(/^(der|die|das)\s+/i, '')}`}
                </span>
                <div>
                  <strong>{deResult.confidence}</strong>
                  <p>{deResult.ruleVi}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STATIC + AUDIO INTERACTIVE SCRIPT SECTIONS */}
        {atlas.sections.map((sec) => (
          <section key={sec.titleVi} className="bk-atlas-section">
            <div className="bk-section-kicker">{sec.titleVi}</div>
            <p className="bk-atlas-sec-desc">{sec.descVi}</p>
            <div
              className={`bk-atlas-grid ${sec.cells.length > 20 ? 'is-kana-grid' : sec.cells.length <= 5 ? 'is-wide-grid' : ''}`}
            >
              {sec.cells.map((cell, idx) => (
                <button
                  key={`${cell.glyph}-${idx}`}
                  type="button"
                  className={`bk-atlas-cell is-${cell.tone ?? 'jade'}`}
                  onClick={() => speak(cell.speakText ?? cell.glyph)}
                  title={`Bấm nghe phát âm: ${cell.speakText ?? cell.glyph}`}
                >
                  <strong lang={meta.bcp47}>{cell.glyph}</strong>
                  <span>{cell.sub}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="bk-page-foot">
        <span>Trang iii</span>
        <span>Hệ chữ & Quy tắc</span>
      </div>
    </div>
  );
}
