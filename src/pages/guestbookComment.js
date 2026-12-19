export default function guestbookComment(search) {
  const comment = new URLSearchParams(search).get("comment") ?? "";
  return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(comment) ? comment : null;
}
