export type ScopedSequenceLesson = {
  id: number;
  lessonNumber: number;
  requireAssignment?: boolean;
};

/**
 * Scoped plans sequence only through entitled lessons. This prevents an
 * omitted earlier unit from permanently blocking an included later unit.
 */
export function isScopedLessonUnlocked(
  lesson: ScopedSequenceLesson,
  siblings: ScopedSequenceLesson[],
  allowedLessonIds: ReadonlySet<number>,
  completedLessonIds: ReadonlySet<number>,
  submittedLessonIds: ReadonlySet<number>,
): boolean {
  const previous = siblings
    .filter((candidate) => allowedLessonIds.has(candidate.id) && candidate.lessonNumber < lesson.lessonNumber)
    .sort((a, b) => b.lessonNumber - a.lessonNumber)[0];
  if (!previous) return true;
  return completedLessonIds.has(previous.id)
    && (!previous.requireAssignment || submittedLessonIds.has(previous.id));
}