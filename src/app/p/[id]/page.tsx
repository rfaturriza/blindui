import Poll from "./Poll";
export const metadata = {
  title: "Choose a design · BlindUI",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <Poll id={(await params).id} />;
}
