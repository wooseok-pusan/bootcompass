import React from 'react';

// 실제 연결 상태에 맞는 안내만 보여 준다
export default function PrivacyNote({ status, className = '' }) {
  let text = '질문은 이 브라우저 안에서만 처리합니다.';
  if (status.ai) text = '질문은 AI 답변을 위해 Google Gemini로 전송됩니다. 이름·학번은 적지 마세요.';
  else if (status.server) text = '질문은 이 서비스의 서버에서 처리합니다. 이름·학번은 적지 마세요.';
  if (status.store) text += ' 답하지 못한 질문은 번호와 이메일을 가린 뒤 FAQ 개선용으로 저장합니다.';
  return <p className={`text-[12px] leading-relaxed text-slate-500 ${className}`}>{text}</p>;
}
