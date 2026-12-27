// Pure UI confirmation contract. Never performs deletion itself.
export type ResetScope = 'book' | 'all-local';
export type ResetContext = {
  ownerRevision: number;
  profileId: string;
  activeProfileId: string;
  lang: string;
  learnerLabel: string;
  bookLabel: string;
  familyIds: readonly string[];
  accountMode: 'guest' | 'local-pbkdf2' | 'server-httponly';
};
export type ResetIntent = Readonly<{ scope: ResetScope; identity: string; learnerLabel: string; bookLabel: string; familyCount: number; accountMode: ResetContext['accountMode'] }>;
function identity(context: ResetContext): string | null {
  if (!context.profileId || context.activeProfileId !== context.profileId || !context.lang || !context.learnerLabel || !context.bookLabel || !context.familyIds.includes(context.profileId) || !Number.isSafeInteger(context.ownerRevision)) return null;
  return JSON.stringify([context.ownerRevision,context.profileId,context.lang,context.learnerLabel,context.bookLabel,[...context.familyIds].sort(),context.accountMode]);
}
export function captureResetIntent(context: ResetContext,scope: ResetScope): ResetIntent | null {
  const key=identity(context);
  if(!key || (scope!=='book'&&scope!=='all-local'))return null;
  return Object.freeze({scope,identity:key,learnerLabel:context.learnerLabel,bookLabel:context.bookLabel,familyCount:context.familyIds.length,accountMode:context.accountMode});
}
export function resetIntentIsCurrent(intent: ResetIntent,context: ResetContext,settingsOpen: boolean): boolean {
  return settingsOpen && identity(context)===intent.identity;
}
export function resetIntentWarning(intent: ResetIntent): string {
  if(intent.scope==='book') return `Xóa tiến độ học của hồ sơ “${intent.learnerLabel}” trong sách ${intent.bookLabel}. Lịch ôn, bài đã học và vị trí học của sách này sẽ bị đặt lại; các sách và hồ sơ khác không bị xóa. Không thể hoàn tác trực tiếp.`;
  const account=intent.accountMode==='local-pbkdf2'?' Tài khoản cục bộ đang đăng nhập cũng sẽ bị xóa.':intent.accountMode==='server-httponly'?' Hiện chưa hỗ trợ xóa an toàn phiên máy chủ; thao tác này không xóa tài khoản hoặc dữ liệu trên máy chủ.':'';
  return `Xóa dữ liệu học trên trình duyệt của phiên hiện tại: cả 8 sách và ${intent.familyCount} hồ sơ gia đình, không chỉ hồ sơ “${intent.learnerLabel}”.${account} Không thể hoàn tác trực tiếp. Sao lưu JSON chỉ chứa sách và hồ sơ đang mở; hãy sao lưu từng sách/hồ sơ cần giữ trước khi xóa.`;
}
