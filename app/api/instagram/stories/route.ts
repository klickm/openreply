import { NextRequest, NextResponse } from "next/server";
import { getCurrentWorkspaceId } from "@/lib/auth";
import { getWorkspaceInstagramAccount } from "@/lib/instagram-accounts";
import {
  createInstagramContext,
  getUserStories,
  MetaApiError,
  StoriesUnsupportedError,
} from "@/lib/instagram/provider";

// Live stories change minute to minute; never serve a cached list.
export const dynamic = "force-dynamic";

/** The account's stories that are live right now, for the campaign picker. */
export async function GET(request: NextRequest) {
  const workspaceId = await getCurrentWorkspaceId();
  if (!workspaceId) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const account = await getWorkspaceInstagramAccount(
    workspaceId,
    request.nextUrl.searchParams.get("instagramAccountId")
  );

  if (!account) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Instagram account not connected. Please connect your account first.",
      },
      { status: 400 }
    );
  }

  try {
    const context = await createInstagramContext(account);
    const stories = await getUserStories({ context });

    return NextResponse.json({
      success: true,
      // Instagram writes offsets as +0000; hand the browser plain ISO dates.
      data: stories.map((story) => {
        const time = Date.parse(story.timestamp);
        return {
          ...story,
          timestamp: Number.isNaN(time)
            ? story.timestamp
            : new Date(time).toISOString(),
        };
      }),
    });
  } catch (err) {
    if (err instanceof StoriesUnsupportedError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: 400 }
      );
    }
    console.error("[Instagram Stories] Error:", err);
    // Meta's message carries no token (the query string is stripped), and it
    // is what tells an operator whether the token lacks the story permission.
    const detail = err instanceof MetaApiError ? err.message : undefined;
    return NextResponse.json(
      { success: false, error: "Failed to fetch Instagram stories", detail },
      { status: 502 }
    );
  }
}
