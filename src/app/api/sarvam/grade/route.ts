import { NextResponse } from "next/server";
import { readDB, recordActivity, writeDB } from "@/lib/db";
import { gradeAnswerWithPrism, handleRouteError } from "@/lib/sarvam";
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
    const userAnswer = String(body.userAnswer || "").trim();

    if (!lessonId || !userAnswer) {
      return NextResponse.json(
        { error: "lessonId matrum userAnswer rendum thevai." },
        { status: 400 }
      );
    }

    const db = readDB();
    let lesson = db.lessons.find((l) => l.id === lessonId);
    if (!lesson && body.lessonSnapshot) {
      lesson = { ...body.lessonSnapshot };
      db.lessons.push(lesson);
    }
    if (!lesson) {
      return NextResponse.json({ error: "Lesson kidaikkala." }, { status: 404 });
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

    if (grade.isCorrect && !alreadyCompleted) {
      lesson.completed = true;
      lesson.xpAwarded = XP_PER_CORRECT_LESSON;
      xpAwarded = XP_PER_CORRECT_LESSON;
      recordActivity(db, {
        xpDelta: XP_PER_CORRECT_LESSON,
        pagesDelta: 1,
        completedLesson: true,
      });
    }

    writeDB(db);

    return NextResponse.json({
      lesson,
      grade,
      xpAwarded,
      progress: db.progress,
    });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

