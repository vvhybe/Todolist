import { APP } from "./app";
import { Frame } from "./frame/Frame";
import { Todo } from "./Todo";

export function App() {
  return (
    <Frame app={APP}>
      <Todo />
    </Frame>
  );
}
