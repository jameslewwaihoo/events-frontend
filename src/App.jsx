import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import EventPage from "./pages/EventPage.jsx";
import WeddingInvitation from "./pages/WeddingInvitation.jsx";
import WeddingGuestbook from "./pages/WeddingGuestbook.jsx";

const publicWeddingSlug = "james-and-poh-yee";
const WeddingGuestbookRoom = lazy(() => import("./pages/WeddingGuestbookRoom.jsx"));

function isWeddingInvitation(slug) {
  return slug === "wedding-preview" || slug === publicWeddingSlug;
}

function InvitationPage() {
  const { slug } = useParams();
  if (isWeddingInvitation(slug)) {
    return <WeddingInvitation key={slug} slug={slug} />;
  }
  return <EventPage />;
}

function GuestbookPage({ room = false }) {
  const { slug } = useParams();
  const { search } = useLocation();
  if (!isWeddingInvitation(slug)) return <Navigate to={`/e/${slug}`} replace />;
  if (!room) return <WeddingGuestbook key={slug + search} slug={slug} />;
  return (
    <Suspense>
      <WeddingGuestbookRoom key={slug + search} slug={slug} />
    </Suspense>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<WeddingInvitation slug={publicWeddingSlug} />} />
      <Route path="/e/:slug" element={<InvitationPage />} />
      <Route path="/e/:slug/guestbook" element={<GuestbookPage />} />
      <Route path="/e/:slug/guestbook/room" element={<GuestbookPage room />} />
      <Route path="*" element={<Navigate to="/e/demo" replace />} />
    </Routes>
  );
}
