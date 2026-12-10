import { Root } from "./root";

/** Every URL renders the same client app; it routes on the client like the original. */
export function generateStaticParams() {
  return [{ slug: [] }];
}
export default function Page() {
  return <Root />;
}
