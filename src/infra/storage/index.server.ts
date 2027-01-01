import process from "node:process";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const client = new S3Client({
	region: process.env.S3_REGION,
	endpoint: process.env.S3_ENDPOINT,
	credentials: {
		accessKeyId: process.env.S3_ACCESS_KEY_ID!,
		secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
	},
	forcePathStyle: true,
});

export function putObject(key: string, body: Uint8Array) {
	return client.send(
		new PutObjectCommand({
			Bucket: process.env.S3_BUCKET!,
			Key: key,
			Body: body,
		}),
	);
}
