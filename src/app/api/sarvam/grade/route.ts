import { NextResponse } from "next/server";
import { getLessonById, getProgress, recordActivity, updateLessonGrade } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import { gradeAnswerWithPrism, handleRouteError } from "@/lib/sarvam";
import { MODEL_LIMITS, validateTextLength } from "@/lib/validation";
import type { DailyLesson } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const XP_PER_CORRECT_LESSON = 25;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      lessonId?: string;
      userAnswer?: string;
      lessonSnapshot?: DailyLesson;
    };

    const lessonId = String(body.lessonId || "").trim();
    const aCheck = validateTextLength(
      String(body.userAnswer || ""),
      "Answer",
      MODEL_LIMITS.prism.maxAnswerChars
    );

    if (!lessonId) {
      return NextResponse.json({ error: "lessonId is required." }, { status: 400 });
    }
    if (!aCheck.ok) {
      return NextResponse.json({ error: aCheck.error }, { status: 400 });
    }
    const userAnswer = aCheck.value;

    const userId = await getCurrentUserId();
    const isGuest = userId === "guest";
    const found = !isGuest ? await getLessonById(lessonId) : undefined;
    const lesson = found ?? (body.lessonSnapshot ? { ...body.lessonSnapshot } : undefined);
    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
    }

    const grade = await gradeAnswerWithPrism({
      lessonSummary: `${lesson.summaryTa}\n${lesson.summaryEn}`,
      question: `${lesson.quizQuestionTa} (${lesson.quizQuestionEn})`,
      expectedAnswer: lesson.expectedAnswerKey,
      userAnswer,
    });

    const alreadyCompleted = lesson.completed;
    let xpAwarded = 0;

    lesson.userAnswer = userAnswer;
    lesson.isCorrect = grade.isCorrect;
    lesson.prismYesProb = grade.yesProbability;
    lesson.prismScore = grade.score;
    lesson.gradedAt = new Date().toISOString();

    let progress = !isGuest ? await getProgress(userId) : undefined;
    if (grade.isCorrect && !alreadyCompleted) {
      lesson.completed = true;
      lesson.xpAwarded = XP_PER_CORRECT_LESSON;
      xpAwarded = XP_PER_CORRECT_LESSON;
      if (!isGuest) {
        progress = await recordActivity(
          {
            xpDelta: XP_PER_CORRECT_LESSON,
            pagesDelta: 1,
            completedLesson: true,
          },
          userId
        );
      }
    }

    if (!isGuest) {
      await updateLessonGrade(lesson);
    }

    return NextResponse.json({
      lesson,
      grade,
      xpAwarded,
      progress,
    });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}
