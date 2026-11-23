import { Routes, Route, Navigate, useParams } from "react-router-dom";
import EventPage from "./pages/EventPage.jsx";
import WeddingInvitation from "./pages/WeddingInvitation.jsx";

function InvitationPage() {
  const { slug } = useParams();
  if (slug === "wedding-preview" || slug === "james-and-poh-yee") {
    return <WeddingInvitation key={slug} slug={slug} />;
  }
  return <EventPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/e/:slug" element={<InvitationPage />} />
      <Route path="*" element={<Navigate to="/e/demo" replace />} />
    </Routes>
  );
}
