import react from "eslint-plugin-react";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";
export default [
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, "react-hooks": hooks },
    rules: {
      "no-unused-vars": "error",
      "no-undef": "error",
      "react/jsx-uses-vars": "error",
      "react/jsx-no-undef": "error",
      ...hooks.configs.recommended.rules,
    },
  },
];
