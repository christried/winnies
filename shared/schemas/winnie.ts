import { z } from "zod";
import { MAX_WINNIE_NAME_LENGTH } from "../constants";

export const winnieNameSchema = z.string().trim().min(1, "Name is required").max(MAX_WINNIE_NAME_LENGTH, "Name is too long");
