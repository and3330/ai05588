import { Redirect } from "wouter";

// Multi-course migration: the dashboard is now the "我的課程" page.
export default function Dashboard() {
  return <Redirect to="/my-courses" />;
}
