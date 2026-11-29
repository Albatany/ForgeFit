# ForgeFit 1.x data exporter

ForgeFit 2.0 stores your data on your device instead of in the 1.x Java server. If you used ForgeFit 1.x, this small tool copies every account out of the 1.x database so you can import it into 2.0.

You only need it if you can no longer open 1.x and press **Settings > Export** there. If 1.x still runs, that button gives you the same file.

## Steps

1. Stop ForgeFit 1.x (close its window or press Ctrl+C). The database is locked while it runs.
2. Find the 1.x `data` folder. It sits next to where you started 1.x and contains `forgefit.mv.db`.
3. Run, with Java 17 or newer:

   ```bash
   java -jar forgefit-legacy-export.jar ./data ./forgefit-exports
   ```

4. You get one file per account, `forgefit-1x-account-<number>.json`. In ForgeFit 2.0, open **Settings > Your data > Import**, pick the file, and repeat for each person on a separate profile.

The tool opens the database read-only, never reads password hashes, and does not change the 1.x files. Passwords do not move to 2.0: profiles there use an optional PIN.

## Build from source

```bash
cd tools/legacy-export
./mvnw -B package
```

The jar is written to `target/forgefit-legacy-export.jar`. Tests run against a real 1.x database created by ForgeFit 1.0.0.
