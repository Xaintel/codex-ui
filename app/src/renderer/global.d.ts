export {};

declare global {
  interface Window {
    desktopEnv?: { backendUrl: string };
    webkitSpeechRecognition?: any;
  }
}
