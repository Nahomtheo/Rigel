import Searching from "@/app/components/Search"
import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Search Ethiopian Listings | Rigel Market",
    description: "Search vehicles, rentals, homes, electronics, clothing and more for sale across Ethiopia. Filter listings by category and region.",
    alternates: { canonical: "/search" },
};

export default function Search(){
    return(
        <Searching/>
    )
}
