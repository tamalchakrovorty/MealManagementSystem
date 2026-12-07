/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/__tests__/**/*.test.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  setupFiles: ["<rootDir>/jest.setup.ts"],
  transform: {
    "^.+\\.tsx?$": ["ts-jest", { tsconfig: { esModuleInterop: true } }],
    // jose ships ESM-only .js, so it has to be compiled to CJS for Jest
    "^.+\\.m?js$": [
      "ts-jest",
      { tsconfig: { esModuleInterop: true, allowJs: true, module: "commonjs" } },
    ],
  },
  transformIgnorePatterns: [
    "node_modules/(?!(jose|bcryptjs)/)",
  ],
};
