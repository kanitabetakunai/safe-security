import App from "./App.jsx";
import DevGameRunner from "./DevGameRunner.jsx";

export default function AppRouter() {
  const params = new URLSearchParams(window.location.search);
  const dev = params.get("dev") === "1";
  return dev ? <DevGameRunner /> : <App />;
}
