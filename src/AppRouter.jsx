import App from "./App.jsx";
import DevGameRunner from "./DevGameRunner.jsx";

const isDevMode = () => {
  if (import.meta.env.PROD) return false;
  const params = new URLSearchParams(window.location.search);
  return params.get("dev") === "1";
};

export default function AppRouter() {
  return isDevMode() ? <DevGameRunner /> : <App />;
}
