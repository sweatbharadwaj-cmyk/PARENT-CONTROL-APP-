import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'dev-dist/**/*', 'node_modules/**/*', 'backend/**/*', 'child-android/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
