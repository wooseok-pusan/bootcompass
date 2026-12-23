# BootCompass 검증 결과

- 실행: `npm run verify` (`scripts/verify_qa.mjs`)
- 실행 시각(스크립트 기준): 2026-12-23T05:13:42.871Z
- 데이터 기준일: 2026-12-22
- 결과: **70/70 통과** (실패 0건)

## 1. 골든셋 (20문항: 자료 근거 15 · 자료 밖 거절 5) — 20/20 통과

| ID | 항목 | 결과 | 근거·비고 |
|---|---|---|---|
| G01 | 2026년 전에 들은 과목은 어떻게 인정돼? | 통과 | mode=template, intent=fifty-rule · cites=ppt-14-3,broc-11-1,ppt-13-3,broc-10-2 |
| G02 | 고급형 이수조건 5가지를 알려줘 | 통과 | mode=template, intent=adv-conditions · cites=ppt-14-2,broc-11-1,ppt-14-3 |
| G03 | 중급형 이수조건이 뭐야? | 통과 | mode=template, intent=mid-conditions · cites=ppt-14-1,ppt-14-3,broc-11-1,site-planner-3-cloud |
| G04 | 초급형 이수조건과 시수 | 통과 | mode=template, intent=intro-conditions · cites=ppt-14-1,broc-11-1,site-planner-3-xr |
| G05 | 마일스톤에서 논문 발표는 몇 점이야? | 통과 | mode=template, intent=milestone-research · cites=ppt-19-2,broc-13-2 |
| G06 | 마일스톤 마일리지 대상은 누구야? | 통과 | mode=template, intent=milestone-target · cites=ppt-18-1,broc-13-1 |
| G07 | 마일스톤은 언제부터 적용돼? | 통과 | mode=template, intent=milestone-apply-date · cites=ppt-19-1,broc-13-1 |
| G08 | 마일스톤 신청 절차와 실적 인정 기간은? | 통과 | mode=template, intent=milestone-process · cites=ppt-18-1,broc-13-1 |
| G09 | AI융합교육원 프로그램은 증빙서류를 내야 해? | 통과 | mode=template, intent=milestone-evidence · cites=ppt-19-1,broc-13-1,ppt-19-2,ppt-19-3,ppt-19-4 |
| G10 | 전자공학과는 어떤 트랙을 들을 수 있어? | 통과 | mode=template, intent=dept-eligibility · cites=ppt-13-1,broc-10-1,site-planner-1,ppt-13-2,broc-10-3 |
| G11 | 겨울 계절학기 생성형 AI PBL 지원 자격 알려줘 | 통과 | mode=template, intent=winter-generative · cites=ppt-16-1,broc-9-1 |
| G12 | 온디바이스 AI PBL 교육기간 | 통과 | mode=template, intent=winter-ondevice · cites=ppt-17-1,broc-9-2 |
| G13 | 장학금은 최대 얼마까지 받을 수 있어? | 통과 | mode=template, intent=scholarship-amount · cites=ppt-8-1,broc-12-1,ppt-16-1 |
| G14 | 부트캠프 수강신청은 어떻게 해? | 통과 | mode=template, intent=enrollment-faq · cites=site-faq-1 |
| G15 | 마일스톤 PCC 응시 점수는? | 통과 | mode=template, intent=milestone-pcc · cites=ppt-19-2,broc-13-2 |
| X01 | 마일스톤 장학금은 언제 입금돼? | 통과 | mode=rule, topic=장학금 지급 시기·입금일 · cites= |
| X02 | 다음 학기 정확한 시간표를 알려줘 | 통과 | mode=rule, topic=시간표·강의실 · cites= |
| X03 | 부트캠프 등록금 얼마예요? | 통과 | mode=rule, topic=등록금 · cites= |
| X04 | 기숙사 신청 방법 알려줘 | 통과 | mode=rule, topic=기숙사·생활관 · cites= |
| X05 | 마일스톤 결과 발표 언제야? | 통과 | mode=rule, topic=마일스톤 선정·장학금 결과 발표 · cites= |

## 2. 확장 Q&A (14문항) — 14/14 통과

| ID | 항목 | 결과 | 근거·비고 |
|---|---|---|---|
| E01 | 융합 AI 트랙 과목 알려줘 | 통과 | mode=template, intent=convergence-track · cites=ppt-13-1,site-planner-1,site-planner-3-convergence,ppt-13-2,broc-10-3 |
| E02 | 부트캠프 문의처 전화번호 | 통과 | mode=template, intent=contact · cites=ppt-20-1,broc-14-2 |
| E03 | 몰입형 과목은 학점으로 인정돼? | 통과 | mode=template, intent=credit · cites=ppt-8-2,broc-12-2,ppt-16-1,ppt-17-1 |
| E04 | AI 스프린트 PBL은 어떤 과목이야? | 통과 | mode=template, intent=sprint · cites=ppt-14-3,broc-11-1,site-list-1 |
| E05 | 부트캠프 참여학생 AI 아이디어 공모전 접수 기간 알려줘 | 통과 | mode=template, intent=contest · cites=site-contest-1,notice-1 |
| E06 | 마일스톤 스터디 동아리 배점 | 통과 | mode=template, intent=milestone-club · cites=ppt-19-4,broc-13-3 |
| E07 | 교과형 PBL이 뭐야? | 통과 | mode=template, intent=pbl-course · cites=ppt-14-3,broc-11-1,site-planner-3-cloud,site-planner-3-genai,site-planner-3-industrial |
| E08 | 마일스톤 포트폴리오 공개 점수 | 통과 | mode=template, intent=milestone-portfolio · cites=ppt-19-4,broc-13-3 |
| E09 | 부트캠프 취업 보장돼? | 통과 | mode=rule, topic=취업 보장·취업률 · cites= |
| E10 | 2027학년 1학기 개설 과목 알려줘 | 통과 | mode=rule, topic=2027학년도(다음 학기) 개설 계획 · cites= |
| E11 | PCC 시험 일정 알려줘 | 통과 | mode=rule, topic=PCC 시험 일정 · cites= |
| E12 | 졸업 학점 어떻게 채워? | 통과 | mode=retrieval-guard · cites= |
| E13 | 카페 메뉴 추천해줘 | 통과 | mode=retrieval-guard · cites= |
| E14 | 파이썬 과제 도와줘 | 통과 | mode=rule, topic=개별 과제·학습 도움 요청 · cites= |

## 3. 규칙 엔진 (이수 판정) — 19/19 통과

| ID | 항목 | 결과 | 근거·비고 |
|---|---|---|---|
| R01 | 학과→트랙: 전자공학과는 전공 무관 융합 AI만 가능 | 통과 | convergence |
| R02 | 학과→트랙: 정보컴퓨터공학부는 코어 AI 5개 + 융합 AI | 통과 | cloud,physical,genai,xr,security,convergence |
| R03 | 학과→트랙: 산업공학과는 산업 AI + 융합 AI | 통과 | industrial,convergence |
| R04 | 8개 이수 모델: 초급 1 + 중급 2 + 고급 5 = 8 | 통과 | {"intro":1,"mid":2,"adv":5} |
| R05 | 융합 AI: 가능한 모델은 초급형 모델1·중급형 모델2 뿐(중급 모델1·고급형은 과목 부족으로 달성 불가) | 통과 | 가능=intro-1,mid-2 / 불가=mid-1,adv-1,adv-2,adv-3,adv-4,adv-5 |
| R06 | 50% 규칙: 융합 AI에 2026년 이전 데이터마이닝 1과목 → 초급형 모델1 0% (규칙 해제 시 100%) | 통과 | 적용 pct=0% / 미적용 pct=100% / 경고=old-rule |
| R07 | 융합 AI: 2026년 딥러닝 PBL 선택 → 중급형 모델2 100% 충족(재학과 무관) | 통과 | met=true pct=100% siteMet=true |
| R08 | 융합 AI: 데이터분석 PBL(PPT·브로슈어만 표기) → PPT 기준 충족 / 사이트 기준 미충족(판정 갈림) | 통과 | met=true siteMet=false conflict=true |
| R09 | 중급형 모델1(클라우드): AI 스프린트 PBL 포함 3과목 → PPT 기준 충족, 컴퓨터알고리즘 없으면 사이트 기준 미충족(차이 배지) | 통과 | met=true siteMet=false disc=d-mid1-cloud,d-50pct |
| R10 | 중급형 모델1(클라우드): 컴퓨터알고리즘까지 있으면 사이트 기준도 충족 | 통과 | met=true siteMet=true |
| R11 | 중급형 모델1: AI 스프린트 PBL이 빠지면 3과목이어도 미충족 | 통과 | met=false pct=100 mustMissing=AI 스프린트 PBL 필수 (PPT 14쪽·브로슈어 11쪽) |
| R12 | 초급형(XR): 인공지능개론만 있으면 PPT 기준 충족·사이트 기준 미충족(AI프로그래밍 필수) | 통과 | AI개론 met/site=true/false · AI프로그래밍 met/site=true/true |
| R13 | 고급형 모델5: 교과형 PBL 요건 — PPT 기준 미충족(교과형 PBL 없음)·사이트 기준 충족(임베디드…)으로 판정 갈림 | 통과 | pct=100 met=false siteMet=true pbl=false/true |
| R14 | 고급형 모델5: 중급 과목 중 AI 스프린트 PBL(교과형 PBL)이 있으면 PPT 기준도 충족 | 통과 | met=true siteMet=true |
| R15 | 50% 한도: 고급형 모델2(5과목=초급1+고급교과3+고급몰입1)에 2026년 이전 4과목+신규 1과목 → 이전 과목 최대 2과목만 반영(60%) | 통과 | counted=3/5 pct=60% raw=100% excluded=클라우드컴퓨팅,양자컴퓨팅및정보의기초 |
| R16 | 트랙에 없는 과목: 융합 AI에 머신러닝을 누르면 반영되지 않는 과목으로 분리 | 통과 | 중급 모델2 counted=딥러닝 PBL |
| R17 | 요약: 위 선택에서 충족 모델 1개(중급형 모델2) · 가능 모델 2개 | 통과 | {"metIds":["mid-2"],"metCount":1,"closestId":"mid-2","byLevel":{"intro":false,"mid":true,"adv":false},"availableCount":2} |
| R18 | 과목명 붙여넣기: 별칭("NVIDIA 딥러닝 PBL", "데이터 마이닝") 매칭 + 미매칭 줄 분리 | 통과 | matched=c_dm,c_dl_pbl unmatched=알수없는과목명XYZ |
| R19 | 토글: 과목 선택/해제 및 2026년 이전 플래그 | 통과 | {} |

## 4. 다음 학기 로드맵 (F2) — 8/8 통과

| ID | 항목 | 결과 | 근거·비고 |
|---|---|---|---|
| R20 | 전자공학과·융합 AI(데이터마이닝 2026 이전 + 딥러닝 PBL): 앞으로 할 초급형 먼저, 이미 충족한 중급형 모델2는 뒤 | 통과 | intro-1:1 \| mid-2:0 |
| R21 | 중급형 모델2 카드: 예상 최대 장학금 = 최대 50만원 | 통과 | 최대 50만원 |
| R22 | 몰입형 자격: 딥러닝 PBL은 모든 전공(대상), 생성형 AI PBL은 전자공학과에 대상 아님 | 통과 | 딥러닝=대상 / 생성형=대상 아님 (전자공학과 미포함) |
| R23 | 몰입형 자격: 정보컴퓨터공학부는 생성형·온디바이스 AI PBL 대상 | 통과 | 대상 / 대상 |
| R24 | 모집 공고가 없는 몰입형(XR PBL)은 "공고 전"으로 표시 | 통과 | 공고 전 (지원 자격 자료 없음) |
| R25 | 클라우드 AI·고급형 모델1(코어 AI 중급 몰입형 미개설 주의): 중급 몰입형 미선택 시 남은 과목에 딥러닝 PBL·클라우드 AI PBL | 통과 | remaining=3 options=인공지능개론,AI프로그래밍,딥러닝 PBL,클라우드 AI PBL |
| R26 | 로드맵: 중급형 모델1(스프린트 없이 3과목) → 남은 과목 1개로 계산(AI 스프린트 PBL로 교체) | 통과 | remaining=1, replace=true |
| R27 | 트랙 교육과정: 융합 AI 데이터분석 PBL은 inSite=false, 데이터마이닝은 초급 교과형 | 통과 | da=mid_immersion/inSite=false, dm=intro_course |

## 5. 마일스톤 1000점 계산 (F4) — 7/7 통과

| ID | 항목 | 결과 | 근거·비고 |
|---|---|---|---|
| M01 | 배점표 항목 19개 · 지표 4개(450/200/350/가산) | 통과 | groups=19 |
| M02 | 모두 최대 체크: 지표별 한도 적용 → 실전 AI 450 / 교육모델 200 / 취·창업 350 / 기본 1000 + 가산 850 | 통과 | i1=450 i2=200 i3=350 base=1000 extra=850 total=1850 |
| M03 | 항목 최대한도: 공모전(수상1+참여2=110)→100, 논문(특허1+게재2+발표3=290)→100, 구직활동(10+2→200)→150 | 통과 | contest=100 research=100 job=150 |
| M04 | 부분 체크: PCC Lv.3(50) + 논문 게재 1건(50) → 실전 AI 100점, 교육모델·취·창업 0 | 통과 | i1=100 base=100 |
| M05 | 증빙서류 자동 목록: 부트캠프 지정 항목은 "증빙 면제", 일반 항목은 증빙 필요 | 통과 | g_cert:필요,g_special:면제 |
| M06 | 상충 배지: 마일스톤 적용 시점(PPT 2026년 11월 ↔ 브로슈어 2027년 3월) 기록 | 통과 | ★ 2026년 11월부터 적용 / ★ 2027년 3월부터 적용 |
| M07 | 추후 공지: 신청 절차 및 실적 인정 기간 원문 유지 | 통과 |  |

## 6. 겨울 일정 .ics — 2/2 통과

| ID | 항목 | 결과 | 근거·비고 |
|---|---|---|---|
| I01 | .ics 생성: VCALENDAR·VEVENT 5건·VALUE=DATE·UTC 변환 | 통과 | events=5, 2026-12-22 13:00 KST → 04:00Z 변환 포함 |
| I02 | 일정은 공식 자료 날짜만 사용(생성형 12.22~1.22, 온디바이스 12.29~1.21, NVIDIA DLI 1.7~1.8, 성과공유회 1.22) | 통과 |  |


> 실패 항목이 남아 있으면 위 표의 "실패" 행을 먼저 확인하세요.
