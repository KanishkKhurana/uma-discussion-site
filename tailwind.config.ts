import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      screens: {
        sm: "550px",
        md: "1000px",
        lg: "1500px",
      },
      fontFamily: {
        sans: ["Halyard Display", "sans-serif"],
      },
      spacing: {
        1: "5px",
        2: "10px",
        3: "15px",
        4: "20px",
        5: "25px",
        6: "30px",
        7: "35px",
        8: "40px",
        9: "45px",
        10: "50px",
        12: "60px",
        16: "80px",
        20: "100px",
        24: "120px",
      },
      fontSize: {
        xs: "12px",
        sm: "14px",
        base: "16px",
        lg: "18px",
        xl: "20px",
        "2xl": "32px",
      },
      colors: {
        "red-100": "hsla(0, 100%, 96%, 1)",
        "red-500": "hsla(0, 100%, 65%, 1)",
        "red-600": "hsla(360, 79%, 59%, 1)",
        green: "hsla(133, 68%, 39%, 1)",
        white: "hsla(0, 0%, 100%, 1)",
        black: "hsla(280, 4%, 15%, 1)",
        "grey-50": "hsla(0, 0%, 96%, 1)",
        "grey-100": "hsla(0, 0%, 94%, 1)",
        "grey-500": "hsla(0, 0%, 84%, 1)",
        "grey-800": "hsla(0, 0%, 34%, 1)",
        "white-opacity-10": "hsla(0, 0%, 100%, 0.1)",
        "red-500-opacity-5": "hsla(0, 100%, 65%, 0.05)",
        "black-opacity-25": "hsla(280, 4%, 15%, 0.25)",
        "black-opacity-50": "hsla(280, 4%, 15%, 0.5)",
        "black-opacity-60": "hsla(280, 4%, 15%, 0.6)",
        "black-opacity-75": "hsla(280, 4%, 15%, 0.75)",
        yellow: "hsla(45, 100%, 51%, 1)",
      },
      boxShadow: {
        shadow1: "0px 12px 20px hsla(280, 4%, 15%, 0.04)",
        shadow2: "-6px 0px 15px hsla(280, 4%, 15%, 0.25)",
        shadow3: "0px 8px 25px rgba(39, 37, 40, 0.25)",
      },
      maxWidth: {
        page: "1190px",
      },
    },
  },
  plugins: [],
};

export default config;
