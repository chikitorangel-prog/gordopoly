// Configuración de Capacitor para compilar Gordopoly 3D en APK Android (Celular + Android TV)
// en la nube mediante GitHub Actions (.github/workflows/build-apk.yml) sin instalar Android Studio en C:.
const config = {
  appId: "com.gordopoly.app",
  appName: "Gordopoly 3D",
  webDir: "client/dist",
  bundledWebRuntime: false,
  server: {
    androidScheme: "http",
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: "#0f192d",
  },
};

export default config;
