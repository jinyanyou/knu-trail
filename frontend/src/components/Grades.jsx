import { useMemo, useState } from 'react'
import BrandMark from './BrandMark.jsx'
import Mascot from './Mascot.jsx'
import { byTerm, floor3, gpa, gpaRaw, graded, POINTS } from '../gpa.js'

// 경북대 학사안내(성적 > 재이수 제한, 교육과정 운영 및 이수에 관한 지침 제12조):
// B- 이하(U 포함) 과목만 재이수, 재이수 성적은 A-까지, 한 학기 9학점 이내.
// A0·A+는 규정상 받을 수 없지만 '받았다면?' 가정용으로 남겨 둔다.
const LOW = new Set(['B-', 'C+', 'C0', 'C-', 'D+', 'D0', 'D-', 'F'])
const RETAKE_GRADES = Object.keys(POINTS) // A+부터, 지금보다 높은 성적만 고르게 한다
const RETAKE_CAP = 'A-'
const RETAKE_TERM_LIMIT = 9
const RULE_URL = 'https://www.knu.ac.kr/wbbs/wbbs/contents/index.action?menu_url=edu/academic03_03_03&menu_idx=44'
const MAX = 4.3
const short = (t) => `${String(t.year).slice(2)}-${t.semester.replace('학기', '').replace('계절', '')}`

// 학기별 평점 막대 (하나의 계열 — 범례 없이 제목이 이름, 값은 막대 위에 직접 표시)
function TermChart({ terms }) {
  const w = 640
  const h = 200
  const pad = { top: 22, bottom: 30, left: 30, right: 8 }
  const bw = Math.min(46, (w - pad.left - pad.right) / terms.length - 10)
  const step = (w - pad.left - pad.right) / terms.length
  const y = (v) => pad.top + (h - pad.top - pad.bottom) * (1 - v / MAX)
  const best = Math.max(...terms.map((t) => t.gpa ?? 0))
  return (
    <svg className="gpa-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="학기별 평점 막대그래프">
      {[1, 2, 3, 4].map((v) => (
        <g key={v}>
          <line x1={pad.left} x2={w - pad.right} y1={y(v)} y2={y(v)} className="gpa-grid" />
          <text x={pad.left - 6} y={y(v) + 4} className="gpa-axis" textAnchor="end">{v}.0</text>
        </g>
      ))}
      {terms.map((t, i) => {
        const x = pad.left + step * i + (step - bw) / 2
        return (
          <g key={`${t.year}${t.semester}`}>
            <title>{`${t.year}년 ${t.semester}: 평점 ${t.gpa?.toFixed(2) ?? '-'} · ${t.credits}학점`}</title>
            <rect x={x - 4} y={pad.top} width={bw + 8} height={h - pad.top - pad.bottom} className="gpa-hit" />
            {t.gpa != null && (
              <path className={`gpa-bar${t.gpa === best ? ' best' : ''}`}
                d={`M${x},${y(0)} V${y(t.gpa) + 4} Q${x},${y(t.gpa)} ${x + 4},${y(t.gpa)} H${x + bw - 4} Q${x + bw},${y(t.gpa)} ${x + bw},${y(t.gpa) + 4} V${y(0)} Z`} />
            )}
            <text x={x + bw / 2} y={y(t.gpa ?? 0) - 5} textAnchor="middle" className="gpa-value">{t.gpa?.toFixed(2) ?? '-'}</text>
            <text x={x + bw / 2} y={h - 10} textAnchor="middle" className="gpa-axis">{short(t)}</text>
          </g>
        )
      })}
      <line x1={pad.left} x2={w - pad.right} y1={y(0)} y2={y(0)} className="gpa-base" />
    </svg>
  )
}

// #/grades — 평점 통계와 재수강 계산
export default function Grades({ report, onBack }) {
  const courses = useMemo(() => graded(report), [report])
  const terms = useMemo(() => byTerm(courses), [courses])
  const [retake, setRetake] = useState({}) // {code: 목표 성적}

  const all = gpa(courses)
  const major = gpa(courses.filter((c) => c.category === '전공필수' || c.category === '전공'))
  const earned = report.courses.filter((c) => !c.planned).reduce((s, c) => s + (c.credits || 0), 0)
  const low = courses.filter((c) => LOW.has(c.grade))
  // 재수강 계산은 셋째 자리까지 — 둘째 자리에서 버리면 A0·A-처럼 0.3점 차이가 같은 숫자로 보인다
  const nowRaw = gpaRaw(courses)
  const afterRaw = gpaRaw(courses.map((c) => (retake[c.code] ? { ...c, grade: retake[c.code] } : c)))
  const now3 = nowRaw == null ? null : floor3(nowRaw)
  const after3 = afterRaw == null ? null : floor3(afterRaw)
  const gain = nowRaw == null || afterRaw == null ? 0 : afterRaw - nowRaw
  const picked = courses.filter((c) => retake[c.code])
  const pickedCredits = picked.reduce((s, c) => s + (c.credits || 0), 0)
  const overCap = picked.some((c) => POINTS[retake[c.code]] > POINTS[RETAKE_CAP])

  if (!courses.length) {
    return (
      <div className="app grades">
      <header className="setup-head">
        <button type="button" className="btn-link setup-back" onClick={onBack}>← 홈으로</button>
        <h1 className="brand"><a className="brand-link" href="#" aria-label="trAIl 홈으로"><BrandMark /></a><span>성적 통계</span></h1>
        <p className="subtitle">경북대 4.3 만점 기준 · 성적증명서처럼 소수 셋째 자리에서 버림 · P/S 과목은 평점에서 제외</p>
      </header>
        <div className="panel empty with-mascot"><Mascot pose="report" size={72} />성적이 있는 과목이 아직 없어요. 프로필 설정에서 성적표를 가져와 보세요.</div>
      </div>
    )
  }
  return (
    <div className="app grades">
      <header className="setup-head">
        <button type="button" className="btn-link setup-back" onClick={onBack}>← 홈으로</button>
        <h1 className="brand"><a className="brand-link" href="#" aria-label="trAIl 홈으로"><BrandMark /></a><span>성적 통계</span></h1>
        <p className="subtitle">경북대 4.3 만점 기준 · 성적증명서처럼 소수 셋째 자리에서 버림 · P/S 과목은 평점에서 제외</p>
      </header>

      <div className="kpis" style={{ '--kpi-cols': 3 }}>
        <div className="panel kpi"><p className="eyebrow">전체 평점</p><p className="kpi-value">{all?.toFixed(2)}<span className="of">/4.3</span></p></div>
        <div className="panel kpi"><p className="eyebrow">전공 평점</p><p className="kpi-value">{major?.toFixed(2) ?? '-'}<span className="of">/4.3</span></p></div>
        <div className="panel kpi"><p className="eyebrow">취득 학점</p><p className="kpi-value">{earned}<span className="of">학점</span></p></div>
      </div>

      <div className="panel">
        <h2>학기별 평점</h2>
        <TermChart terms={terms} />
        <details className="alts">
          <summary>표로 보기</summary>
          <table className="gpa-table">
            <thead><tr><th>학기</th><th>평점</th><th>평점 반영 학점</th><th>과목</th></tr></thead>
            <tbody>
              {terms.map((t) => (
                <tr key={`${t.year}${t.semester}`}>
                  <td>{t.year}년 {t.semester}</td><td>{t.gpa?.toFixed(2)}</td><td>{t.credits}</td>
                  <td>{t.courses.map((c) => `${c.name} ${c.grade}`).join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>

      <div className="panel">
        <h2>재수강하면 평점이 얼마나 오를까?</h2>
        {low.length === 0 ? (
          <p className="muted">재수강할 수 있는 B- 이하 과목이 없어요.</p>
        ) : (
          <>
            <p className="muted">B- 이하 과목은 재수강할 수 있어요. 목표 성적을 골라 보세요. 규정상 재수강 성적은 A-까지라, A0·A+는 '받았다면?' 가정이에요. 재수강하면 이전 성적은 평점에서 빠져요.</p>
            <ul className="course-list retake-list">
              {low.map((c) => (
                <li key={`${c.code}${c.year}`}>
                  <div className="c-main">
                    <span className="c-name">{c.name}</span>
                    <span className="c-meta">{c.year}년 {c.semester} · {c.credits}학점 · 지금 {c.grade}{c.retake ? ` · 이미 재수강한 과목${c.retake.grade ? ` (이전 ${c.retake.grade})` : ''}` : ''}</span>
                  </div>
                  <select aria-label={`${c.name} 재수강 목표 성적`} value={retake[c.code] ?? ''}
                    onChange={(e) => setRetake({ ...retake, [c.code]: e.target.value || undefined })}>
                    <option value="">재수강 안 함</option>
                    {RETAKE_GRADES.filter((g) => POINTS[g] > POINTS[c.grade]).map((g) => <option key={g} value={g}>{POINTS[g] > POINTS[RETAKE_CAP] ? `${g} (가정)` : g}</option>)}
                  </select>
                </li>
              ))}
            </ul>
            <p className="retake-result">
              전체 평점 <b>{now3?.toFixed(3)}</b> → <b className={gain > 1e-9 ? 'up' : ''}>{after3?.toFixed(3)}</b>
              {gain > 1e-9 && <span className="muted"> (+{floor3(gain + 1e-9).toFixed(3)})</span>}
            </p>
            <p className="muted">재수강 계산은 차이가 보이도록 소수 넷째 자리에서 버려 셋째 자리까지 보여 줘요.</p>
            {overCap && <p className="muted">A0·A+를 고른 과목이 있어요. 실제로는 A-까지만 받을 수 있어서 이 평점은 가정이에요.</p>}
            {pickedCredits > RETAKE_TERM_LIMIT && <p className="muted">고른 과목이 {pickedCredits}학점이에요. 재수강은 한 학기 {RETAKE_TERM_LIMIT}학점까지라 여러 학기에 나눠 들어야 해요.</p>}
            <p className="muted">
              경북대 재수강 규정: B- 이하(U 포함) 과목만 · 재수강 성적은 A-까지 · 한 학기 {RETAKE_TERM_LIMIT}학점 이내 신청 · 과목별 재수강 횟수 제한은 학사안내에 따로 나와 있지 않아요.
              {' '}<a href={RULE_URL} target="_blank" rel="noreferrer">학사안내 보기</a>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
