import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "@/dom/router";
import { ApiError, createPost, uploadPostImage } from "../../api/client";
import { ArrowLeftIcon, Button, Card, ImageIcon, Input, Textarea, XIcon, useToast } from "../../components/ui";
import type { PostPrefill } from "../../types";
import { Div, Form, H1, Button as HButton, Img, Input as HInput, P, type InputHandle } from "@/dom/dom";
import { objectUrl } from "@/dom/platform";

export default function NewPostPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const prefill = (location.state as { prefill?: PostPrefill } | null)?.prefill;

  const [title, setTitle] = useState(prefill?.title ?? "");
  const [content, setContent] = useState(prefill?.content ?? "");
  const [attachment, setAttachment] = useState(prefill ?? null);
  // A picture of the user's own, for posts that do not come from an analysis.
  const [picture, setPicture] = useState<File | null>(null);
  const pictureInput = useRef<InputHandle>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const post = await createPost({
        title: title.trim(),
        content: content.trim(),
        analysis_id: attachment?.analysis_id ?? null,
      });
      if (picture) {
        try {
          await uploadPostImage(post.id, picture);
        } catch (err) {
          // The post exists either way; say plainly that the picture is missing.
          toast(
            err instanceof ApiError ? `Post published, but the picture failed: ${err.message}` : "Post published, but the picture could not be uploaded.",
            "error",
          );
          navigate(`/community/${post.id}`, { replace: true });
          return;
        }
      }
      toast("Post published.", "success");
      navigate(`/community/${post.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not publish the post.");
      setSubmitting(false);
    }
  };

  return (
    <Div className="mx-auto max-w-2xl">
      <Link to="/community" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700">
        <ArrowLeftIcon className="h-4 w-4" /> Back to community
      </Link>
      <H1 className="text-2xl font-bold text-slate-800">New community post</H1>
      <P className="mt-1 text-sm text-slate-500">Share a question or useful experience with the community.</P>

      <Card className="mt-6">
        <Form onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="What would you like help with?"
            maxLength={255}
            required
          />
          <Textarea
            label="Post"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Describe your question and include any useful details."
            rows={9}
            maxLength={10000}
            required
          />

          {attachment?.image_url && (
            <Div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <Div className="flex items-start gap-3">
                <Img src={attachment.image_url} alt="AI analysis attachment" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                <Div className="min-w-0 flex-1">
                  <P className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <ImageIcon className="h-4 w-4" /> AI analysis attached
                  </P>
                  <P className="mt-1 text-xs leading-relaxed text-slate-500">
                    The analyzed photo will appear with this post.
                  </P>
                </Div>
                <HButton
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove analysis attachment"
                  title="Remove attachment"
                  className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-800"
                >
                  <XIcon className="h-4 w-4" />
                </HButton>
              </Div>
            </Div>
          )}

          {!attachment?.image_url && (
            <Div>
              <HInput
                ref={pictureInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setPicture(file);
                }}
              />
              {picture ? (
                <Div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <Div className="flex items-start gap-3">
                    <Img src={objectUrl(picture)} alt="Picture for this post" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                    <Div className="min-w-0 flex-1">
                      <P className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                        <ImageIcon className="h-4 w-4" /> Picture added
                      </P>
                      <P className="mt-1 text-xs leading-relaxed text-slate-500">It will appear with this post.</P>
                    </Div>
                    <HButton
                      type="button"
                      onClick={() => setPicture(null)}
                      aria-label="Remove picture"
                      className="rounded-lg p-2 text-slate-500"
                    >
                      <XIcon className="h-4 w-4" />
                    </HButton>
                  </Div>
                </Div>
              ) : (
                <Button type="button" variant="secondary" onClick={() => pictureInput.current?.click()}>
                  <ImageIcon className="h-4 w-4" /> Add a picture
                </Button>
              )}
            </Div>
          )}

          {error && <P className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</P>}

          <Div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Link to="/community" className="inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</Link>
            <Button type="submit" loading={submitting} disabled={!title.trim() || !content.trim()}>
              Publish post
            </Button>
          </Div>
        </Form>
      </Card>
    </Div>
  );
}
