import React from "react";
import MyCourses from "./my-courses";

// Render MyCourses directly instead of redirecting so that the "/dashboard" route
// can be used as the "首頁" bottom tab, while "/my-courses" remains as "課程".
export default function Dashboard() {
  return <MyCourses />;
}
