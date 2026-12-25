import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function ResumeDownload({ path, name }: { path: string; name: string }) {
  const query = useQuery({ queryKey: ["resume-url", path], staleTime: 30_000, refetchInterval: 45_000, queryFn: async () => {
    const { data, error } = await supabase.storage.from("resumes").createSignedUrl(path, 60, { download: name });
    if (error) throw error;
    return data.signedUrl;
  } });
  if (query.isError) return <Button variant="outline" className="min-h-11" onClick={() => void query.refetch()}>Tentar carregar currículo</Button>;
  if (!query.data) return <p role="status" className="text-sm text-muted-foreground">Preparando currículo...</p>;
  return <Button asChild variant="outline" className="min-h-11"><a href={query.data} target="_blank" rel="noopener noreferrer">Baixar currículo<span className="sr-only"> (abre em nova aba)</span></a></Button>;
}