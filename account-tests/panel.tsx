import { createRoot } from "react-dom/client";
import { AccountPanel } from "../src/account/AccountPanel";
import "../src/reader.css";
const root = document.getElementById("root");
if (root) createRoot(root).render(<AccountPanel lang="es" />);
