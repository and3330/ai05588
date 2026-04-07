import React from "react";
import { useParams, useLocation } from "wouter";

export default function ForumPost() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();

  React.useEffect(() => {
    setLocation("/forum");
  }, [params.id, setLocation]);

  return null;
}
