/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Theme tokens -> CSS vars so utilities track light/dark automatically.
        // rgb(<triple> / <alpha-value>) lets opacity modifiers (bg-crimson/20) work.
        void: "rgb(var(--rgb-void) / <alpha-value>)",
        ink: "rgb(var(--rgb-ink) / <alpha-value>)",
        glass: "rgb(var(--rgb-glass) / <alpha-value>)",
        "glass-muted": "rgb(var(--rgb-glass-muted) / <alpha-value>)",
        cyan: "rgb(var(--rgb-cyan) / <alpha-value>)",
        crimson: "rgb(var(--rgb-crimson) / <alpha-value>)",
        mint: "rgb(var(--rgb-mint) / <alpha-value>)",
        gold: "rgb(var(--rgb-gold) / <alpha-value>)",
        muted: "rgb(var(--rgb-muted) / <alpha-value>)",
        primary: "rgb(var(--rgb-primary) / <alpha-value>)",
        // "white" is used as the readable foreground across screens; point it at the
        // theme's primary text color so it never renders white-on-white in light mode.
        white: "rgb(var(--rgb-primary) / <alpha-value>)",
        // Premium neon-premium palette (RGB triple vars so rgb(var(--…) / <alpha>) is valid)
        "suit-spade": "rgb(var(--rgb-suit-spade) / <alpha-value>)",
        "suit-heart": "rgb(var(--rgb-suit-heart) / <alpha-value>)",
        "suit-club": "rgb(var(--rgb-suit-club) / <alpha-value>)",
        "suit-diamond": "rgb(var(--rgb-suit-diamond) / <alpha-value>)",
        "glow-cyan": "rgb(var(--rgb-glow-cyan) / <alpha-value>)",
        "glow-crimson": "rgb(var(--rgb-glow-crimson) / <alpha-value>)",
      },
      fontFamily: {
        display: "var(--font-display)",
        mono: "var(--font-mono)",
      },
    },
  },
  plugins: [],
}
