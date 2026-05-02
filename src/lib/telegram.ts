export const getTelegram = () => {
  return (window as any).Telegram?.WebApp;
};

export const safeShowAlert = (message: string) => {
  const tg = getTelegram();
  if (tg && tg.isVersionAtLeast('6.2')) {
    tg.showAlert(message);
  } else {
    alert(message);
  }
};

export const safeShowConfirm = (message: string, callback: (ok: boolean) => void) => {
  const tg = getTelegram();
  if (tg && tg.isVersionAtLeast('6.2')) {
    tg.showConfirm(message, callback);
  } else {
    const result = confirm(message);
    callback(result);
  }
};
