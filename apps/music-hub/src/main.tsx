import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// No <StrictMode>: @threegpu/fiber's async WebGPURenderer must not be double-mounted
// (same as Adventure Lab and Snow Lab).
createRoot(document.getElementById("root")!).render(<App />);
