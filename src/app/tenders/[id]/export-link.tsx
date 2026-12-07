import Link from "next/link";
export function ExportLink({id}:{id:string}) { return <Link className="primary-button" href={"/tenders/"+id+"/export"}>Download compliance index PDF</Link>; }
