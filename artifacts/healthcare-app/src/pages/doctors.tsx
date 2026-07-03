import { useState } from "react";
import { Link } from "wouter";
import { useListDoctors, useListSpecializations, getListDoctorsQueryKey } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Stethoscope, Star, Clock } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function DoctorsPage() {
  const [search, setSearch] = useState("");
  const [specialization, setSpecialization] = useState("all");

  const { data: specs } = useListSpecializations();
  const { data: doctors, isLoading } = useListDoctors(
    {
      name: search || undefined,
      specialization: specialization !== "all" ? specialization : undefined,
    },
    { query: { queryKey: getListDoctorsQueryKey({ name: search || undefined, specialization: specialization !== "all" ? specialization : undefined }) } },
  );

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Find a Doctor</h1>
        <p className="text-muted-foreground text-sm mt-1">Search and book appointments with our specialists</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by doctor name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-11"
            data-testid="input-search"
          />
        </div>
        <Select value={specialization} onValueChange={setSpecialization}>
          <SelectTrigger className="w-full sm:w-56 h-11" data-testid="select-specialization">
            <SelectValue placeholder="All specializations" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All specializations</SelectItem>
            {specs?.map((spec) => (
              <SelectItem key={spec} value={spec}>{spec}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Doctors grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-52 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : (doctors?.length ?? 0) === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Stethoscope size={48} className="mx-auto mb-3 opacity-20" />
          <p className="font-medium">No doctors found</p>
          <p className="text-sm mt-1">Try adjusting your search filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {doctors?.map((doctor) => (
            <Link key={doctor.id} href={`/doctors/${doctor.id}`}>
              <div
                className="bg-card rounded-xl border border-card-border p-5 hover:border-primary/40 hover:shadow-md transition-all cursor-pointer group"
                data-testid={`card-doctor-${doctor.id}`}
              >
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/15 transition-colors">
                    <span className="text-primary font-bold text-lg">
                      {doctor.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-foreground truncate">{doctor.name}</h3>
                    <p className="text-sm text-muted-foreground truncate">{doctor.specialization}</p>
                  </div>
                </div>

                {doctor.bio && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{doctor.bio}</p>
                )}

                <div className="flex items-center justify-between mt-auto pt-3 border-t border-border">
                  <div className="flex items-center gap-2">
                    {doctor.yearsExperience != null && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock size={12} />
                        {doctor.yearsExperience} yrs exp
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {doctor.onLeave ? (
                      <Badge variant="destructive" className="text-xs">On Leave</Badge>
                    ) : doctor.available ? (
                      <Badge className="text-xs bg-green-100 text-green-700 hover:bg-green-100 border-green-200">Available</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">Unavailable</Badge>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
