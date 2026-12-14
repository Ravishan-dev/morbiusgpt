"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, SendHorizonal } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const page = () => {
  const [open, setOpen] = useState(false);

  return (
    <main className="w-screen h-screen bg-black">
      <section className="flex justify-between p-3 mx-3 my-3">
        <p className="font-bold text-3xl text-white">Sementic Search Engine</p>
        <Button variant={"default"} onClick={() => setOpen(true)}>
          <Plus /> {"Create Note"}
        </Button>
      </section>

      <section className="flex justify-center items-center mt-5">
        <Card className="w-[600px] border-2 border-white bg-black">
          <CardContent></CardContent>
        </Card>
      </section>

      <section className="flex w-screen justify-center items-center">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Are you absolutely sure?</DialogTitle>
              <DialogDescription>
                This action cannot be undone. This will permanently delete your
                account and remove your data from our servers.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col">
              <form>
                <Textarea placeholder="Enter your new text here" />
              </form>
              <Button className={"mt-3"} variant={"default"}>
                Create Note
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </section>

      <section className="flex flex-row items-center px-5 py-5 justify-center">
        <form>
          <Input placeholder="ask anything" className="w-[600px] text-white" />
        </form>
        <Button className={"mx-5"} variant={"default"}>
          <SendHorizonal />
        </Button>
      </section>
    </main>
  );
};

export default page;
