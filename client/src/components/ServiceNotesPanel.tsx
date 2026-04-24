import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ServiceNotesPanelProps {
  serviceRequestId: number;
}

export function ServiceNotesPanel({ serviceRequestId }: ServiceNotesPanelProps) {
  const [content, setContent] = useState("");
  const utils = trpc.useUtils();

  const { data, isLoading, error } = trpc.serviceNotes.list.useQuery({
    serviceRequestId,
  });

  const addNote = trpc.serviceNotes.add.useMutation({
    onSuccess: () => {
      setContent("");
      utils.serviceNotes.list.invalidate({ serviceRequestId });
    },
  });

  const deleteNote = trpc.serviceNotes.delete.useMutation({
    onSuccess: () => {
      utils.serviceNotes.list.invalidate({ serviceRequestId });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Internal Notes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add note form */}
        <div className="space-y-2">
          <Textarea
            placeholder="Add an internal note…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
          />
          <Button
            size="sm"
            disabled={addNote.isPending || content.trim().length === 0}
            onClick={() =>
              addNote.mutate({ serviceRequestId, content: content.trim() })
            }
          >
            {addNote.isPending ? "Adding…" : "Add Note"}
          </Button>
          {addNote.isError && (
            <p className="text-sm text-destructive">{addNote.error.message}</p>
          )}
        </div>

        {/* Notes list */}
        {isLoading ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-16 bg-muted rounded" />
            <div className="h-16 bg-muted rounded" />
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">
            Error loading notes: {error.message}
          </p>
        ) : data?.notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notes yet.</p>
        ) : (
          <div className="space-y-3">
            {data?.notes.map((note) => (
              <div
                key={note.id}
                className="rounded-md border bg-muted/30 px-3 py-2 text-sm space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Author #{note.authorId} &middot;{" "}
                    {new Date(note.createdAt).toLocaleString()}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs text-destructive hover:text-destructive"
                    disabled={deleteNote.isPending}
                    onClick={() => deleteNote.mutate({ noteId: note.id })}
                  >
                    Delete
                  </Button>
                </div>
                <p className="whitespace-pre-wrap">{note.content}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
