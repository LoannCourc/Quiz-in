// Configuration d'Expo : app.json, inchangé pour tous les profils. Deux exceptions, facultatives :
// - CAST_RECEIVER_APP_ID (profil EAS preview-essai-tv) remplace le récepteur Cast, pour tester la TV d'essai sans toucher
//   à la production ;
// - APP_VARIANT=development (build local, docs/essai-famille-blur.md) donne « Quiz'in Dev », une appli Android séparée
//   qui s'installe à côté de celle du store.
const DEV_SCHEME = 'quizin-dev';

// Adresses à elle : le QR code d'Expo ouvre « Quiz'in Dev », jamais l'appli du store (qui répond à exp+quizin), et les
// liens de partie (quizin-play.web.app/join) restent à l'appli du store.
function withDevVariant(config) {
  const { intentFilters, ...android } = config.android;
  return {
    ...config,
    name: `${config.name} Dev`,
    scheme: DEV_SCHEME,
    android: { ...android, package: `${android.package}.dev` },
    plugins: [...config.plugins, ['expo-dev-client', { addGeneratedScheme: false }]],
  };
}

function withCastReceiver(config, receiverAppId) {
  const plugins = config.plugins.map((plugin) =>
    Array.isArray(plugin) && plugin[0] === 'react-native-google-cast' ? [plugin[0], { ...plugin[1], receiverAppId }] : plugin,
  );
  return { ...config, plugins };
}

module.exports = ({ config }) => {
  const receiverAppId = process.env.CAST_RECEIVER_APP_ID;
  const withReceiver = receiverAppId ? withCastReceiver(config, receiverAppId) : config;
  return process.env.APP_VARIANT === 'development' ? withDevVariant(withReceiver) : withReceiver;
};
