import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { clearTables } from "@/lib/clearTables";

// Admin-only "Clear data" pill for a page. `tables` are the snake_case Supabase
// tables holding that page's data; `label` names them in the confirmation.
export default function ClearDataButton({ tables, label }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  if (!isAdmin(user)) return null;
  return (
    <AlertDialog>
      <AlertDialogTrigger
        className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-100"
        aria-label={`Clear ${label} data`}
      >
        <Trash2 className="h-3.5 w-3.5" /> Clear {label} data
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear {label} data?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes every {label} record (the same data on this page).
            Hindi na maibabawi.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="text-slate-600">Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-rose-600 text-white hover:bg-rose-700"
            onClick={() => {
              clearTables(tables).then(() => queryClient.invalidateQueries());
            }}
          >
            Yes, wipe {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
